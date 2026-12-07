import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { html, raw } from "hono/html";
import type { HtmlEscapedString } from "hono/utils/html";

type User = { id: number; username: string; name: string; email: string; role: "customer" | "admin" };
type Env = { Bindings: Cloudflare.Env; Variables: { user: User | null } };

const SESSION_COOKIE = "session";

const app = new Hono<Env>();

async function hashPassword(password: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`xbow-demo:${password}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A path on this site, or "/" for anything that could leave it. */
function safeNext(next: string | undefined): string {
  if (!next) return "/";
  const base = "https://same-origin.invalid";
  const url = new URL(next, base);
  // Dot segments can collapse "/..//host" into "//host", which a browser
  // reads as another site, so squash leading slashes after resolving.
  return url.origin === base ? url.pathname.replace(/^\/+/, "/") + url.search + url.hash : "/";
}

function layout(title: string, user: User | null, body: HtmlEscapedString | Promise<HtmlEscapedString>) {
  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>${title} · Trailhead Outfitters</title>
        <style>
          body { font-family: system-ui, sans-serif; max-width: 48rem; margin: 2rem auto; padding: 0 1rem; }
          nav { display: flex; gap: 1rem; margin-bottom: 2rem; }
          .comment { border-top: 1px solid #ddd; padding: 0.5rem 0; }
        </style>
      </head>
      <body>
        <nav>
          <a href="/">Shop</a>
          <a href="/search">Search</a>
          ${user
            ? html`<a href="/orders">My orders</a>${user.role === "admin" ? html`<a href="/admin/users">Admin</a>` : ""}
                <form method="post" action="/logout" style="margin:0"><button>Log out ${user.username}</button></form>`
            : html`<a href="/login">Log in</a>`}
        </nav>
        <h1>${title}</h1>
        ${body}
        <footer style="margin-top:3rem;font-size:0.875rem"><a href="/unsubscribe">Email preferences</a></footer>
      </body>
    </html>`;
}

app.use("*", secureHeaders(), csrf());

app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

app.use("*", async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token
    ? await c.env.DB.prepare(
        "SELECT u.id, u.username, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
      )
        .bind(token)
        .first<User>()
    : null;
  c.set("user", user);
  await next();
});

const requireUser = async (c: any, next: () => Promise<void>) => {
  if (!c.get("user")) return c.redirect(`/login?next=${encodeURIComponent(c.req.path)}`);
  await next();
};

const requireAdmin = async (c: any, next: () => Promise<void>) => {
  const user = c.get("user") as User | null;
  if (!user) return c.redirect(`/login?next=${encodeURIComponent(c.req.path)}`);
  if (user.role !== "admin") return c.text("Forbidden", 403);
  await next();
};

app.get("/health", (c) => c.json({ ok: true }));

app.get("/", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, name, price_cents FROM products ORDER BY id").all<{
    id: number;
    name: string;
    price_cents: number;
  }>();
  return c.html(
    layout(
      "Shop",
      c.get("user"),
      html`<ul>
        ${results.map((p) => html`<li><a href="/products/${p.id}">${p.name}</a> £${(p.price_cents / 100).toFixed(2)}</li>`)}
      </ul>`,
    ),
  );
});

app.get("/login", (c) => {
  const next = safeNext(c.req.query("next"));
  return c.html(
    layout(
      "Log in",
      c.get("user"),
      html`<form method="post" action="/login?next=${encodeURIComponent(next)}">
        <label>Username <input name="username" /></label>
        <label>Password <input name="password" type="password" /></label>
        <button>Log in</button>
      </form>`,
    ),
  );
});

app.post("/login", async (c) => {
  const form = await c.req.parseBody();
  const username = String(form.username ?? "");
  const passwordHash = await hashPassword(String(form.password ?? ""));
  const user = await c.env.DB.prepare("SELECT id FROM users WHERE username = ? AND password_hash = ?")
    .bind(username, passwordHash)
    .first<{ id: number }>();
  if (!user) return c.html(layout("Log in", null, html`<p>Wrong username or password.</p><a href="/login">Try again</a>`), 401);

  const token = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO sessions (token, user_id) VALUES (?, ?)").bind(token, user.id).run();
  setCookie(c, SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  return c.redirect(safeNext(c.req.query("next")));
});

app.post("/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.redirect("/");
});

app.get("/products/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const product = await c.env.DB.prepare("SELECT id, name, description, price_cents FROM products WHERE id = ?")
    .bind(id)
    .first<{ id: number; name: string; description: string; price_cents: number }>();
  if (!product) return c.notFound();
  const { results: comments } = await c.env.DB.prepare(
    "SELECT c.body, u.username FROM comments c JOIN users u ON u.id = c.user_id WHERE c.product_id = ? ORDER BY c.id",
  )
    .bind(id)
    .all<{ body: string; username: string }>();
  return c.html(
    layout(
      product.name,
      c.get("user"),
      html`<p>${product.description}</p>
        <p>£${(product.price_cents / 100).toFixed(2)}</p>
        <h2>Reviews</h2>
        ${comments.map((r) => html`<div class="comment"><strong>${r.username}</strong>: ${r.body}</div>`)}
        ${c.get("user")
          ? html`<form method="post" action="/products/${product.id}/comments">
              <textarea name="body" required></textarea><button>Add review</button>
            </form>`
          : html`<p><a href="/login?next=/products/${product.id}">Log in</a> to leave a review.</p>`}`,
    ),
  );
});

app.post("/products/:id/comments", requireUser, async (c) => {
  const id = Number(c.req.param("id"));
  const body = String((await c.req.parseBody()).body ?? "").slice(0, 2000);
  if (body.trim()) {
    await c.env.DB.prepare("INSERT INTO comments (product_id, user_id, body) VALUES (?, ?, ?)")
      .bind(id, c.get("user")!.id, body)
      .run();
  }
  return c.redirect(`/products/${id}`);
});

app.get("/unsubscribe", (c) => {
  const email = c.req.query("email");
  if (!email) {
    return c.html(
      layout(
        "Email preferences",
        c.get("user"),
        html`<p>Enter your address to stop receiving marketing emails.</p>
          <form><input name="email" type="email" required /><button>Unsubscribe</button></form>`,
      ),
    );
  }
  // Bold the address so people can check they unsubscribed the right one.
  return c.html(
    layout(
      "Unsubscribed",
      c.get("user"),
      html`<p>${raw(`<strong>${email}</strong> won't receive any more marketing emails.`)}</p>`,
    ),
  );
});

app.get("/search", async (c) => {
  const q = c.req.query("q") ?? "";
  const { results } = q
    ? await c.env.DB.prepare("SELECT id, name FROM products WHERE name LIKE ? ORDER BY id")
        .bind(`%${q}%`)
        .all<{ id: number; name: string }>()
    : { results: [] };
  return c.html(
    layout(
      "Search",
      c.get("user"),
      html`<form><input name="q" value="${q}" /><button>Search</button></form>
        <ul>
          ${results.map((p) => html`<li><a href="/products/${p.id}">${p.name}</a></li>`)}
        </ul>`,
    ),
  );
});

app.get("/orders", requireUser, async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT o.id, p.name, o.quantity FROM orders o JOIN products p ON p.id = o.product_id WHERE o.user_id = ? ORDER BY o.id",
  )
    .bind(c.get("user")!.id)
    .all<{ id: number; name: string; quantity: number }>();
  return c.html(
    layout(
      "My orders",
      c.get("user"),
      html`<ul>
        ${results.map((o) => html`<li><a href="/orders/${o.id}">Order ${o.id}</a>: ${o.quantity} × ${o.name}</li>`)}
      </ul>`,
    ),
  );
});

app.get("/orders/:id", requireUser, async (c) => {
  const order = await c.env.DB.prepare(
    "SELECT o.id, o.quantity, o.shipping_address, p.name FROM orders o JOIN products p ON p.id = o.product_id WHERE o.id = ? AND o.user_id = ?",
  )
    .bind(Number(c.req.param("id")), c.get("user")!.id)
    .first<{ id: number; quantity: number; shipping_address: string; name: string }>();
  if (!order) return c.notFound();
  return c.html(
    layout(
      `Order ${order.id}`,
      c.get("user"),
      html`<p>${order.quantity} × ${order.name}</p>
        <p>Ships to: ${order.shipping_address}</p>`,
    ),
  );
});

app.get("/admin/users", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT username, name, email, role FROM users ORDER BY id").all<User>();
  return c.html(
    layout(
      "Users",
      c.get("user"),
      html`<table>
        ${results.map((u) => html`<tr><td>${u.username}</td><td>${u.name}</td><td>${u.email}</td><td>${u.role}</td></tr>`)}
      </table>`,
    ),
  );
});

export default app;
