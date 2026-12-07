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

/** **bold** and _italic_ in reviews. */
function formatReview(body: string): string {
  return body.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/_(.+?)_/g, "<em>$1</em>");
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

const gbp = (cents: number) => `£${(cents / 100).toFixed(2)}`;

const TILES: Record<string, string> = {
  Packs: "from-amber-100 to-orange-200",
  Sleep: "from-indigo-100 to-sky-200",
  Cook: "from-orange-100 to-rose-200",
  Water: "from-cyan-100 to-sky-200",
  Light: "from-yellow-100 to-amber-200",
  Clothing: "from-emerald-100 to-teal-200",
  Gear: "from-stone-100 to-stone-300",
};

function tile(category: string, emoji: string, size: "sm" | "lg" = "sm") {
  return html`<div
    class="flex items-center justify-center bg-gradient-to-br ${TILES[category] ?? TILES.Gear} ${size === "lg"
      ? "aspect-square rounded-3xl text-[12rem]"
      : "aspect-[4/3] rounded-2xl text-6xl"}"
  >
    <span class="drop-shadow-sm transition duration-300 group-hover:scale-110 group-hover:-rotate-6">${emoji}</span>
  </div>`;
}

const button =
  "inline-flex items-center justify-center gap-2 rounded-full bg-pine-800 px-5 py-2.5 text-sm font-semibold text-cream shadow-sm transition hover:bg-pine-700";
const input =
  "w-full rounded-xl border border-sand bg-white px-4 py-2.5 text-sm shadow-inner outline-none transition focus:border-pine-600 focus:ring-2 focus:ring-pine-600/20";
const card = "rounded-3xl border border-sand bg-white p-6 shadow-sm";

function layout(title: string, user: User | null, body: HtmlEscapedString | Promise<HtmlEscapedString>) {
  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${title} · Trailhead Outfitters</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,800&family=Inter:wght@400;500;600&display=swap"
        />
        <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
        <style type="text/tailwindcss">
          @theme {
            --font-sans: "Inter", system-ui, sans-serif;
            --font-display: "Fraunces", Georgia, serif;
            --color-cream: #f8f4ec;
            --color-sand: #e9e1d0;
            --color-rust: #c2562b;
            --color-pine-600: #3d7457;
            --color-pine-700: #2c5a43;
            --color-pine-800: #1f4433;
            --color-pine-900: #15302a;
          }
        </style>
      </head>
      <body class="flex min-h-screen flex-col bg-cream font-sans text-pine-900 antialiased">
        <div class="bg-pine-900 py-2 text-center text-xs font-medium tracking-wide text-cream/90">
          Free UK delivery over £50 · 30-day returns · Repairs for life
        </div>
        <header class="sticky top-0 z-10 border-b border-sand bg-cream/90 backdrop-blur">
          <div class="mx-auto flex max-w-6xl items-center gap-6 px-6 py-4">
            <a href="/" class="flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight">
              <span class="text-3xl">⛰️</span> Trailhead<span class="text-rust">.</span>
            </a>
            <form action="/search" class="hidden flex-1 md:block">
              <input name="q" placeholder="Search tents, stoves, socks…" class="${input} rounded-full" />
            </form>
            <nav class="ml-auto flex items-center gap-5 text-sm font-medium">
              <a href="/" class="hover:text-rust">Shop</a>
              <a href="/search" class="hover:text-rust md:hidden">Search</a>
              ${user
                ? html`<a href="/orders" class="hover:text-rust">My orders</a>
                    ${user.role === "admin" ? html`<a href="/admin/users" class="hover:text-rust">Admin</a>` : ""}
                    <form method="post" action="/logout" class="m-0">
                      <button class="rounded-full border border-pine-800/20 px-4 py-1.5 hover:bg-sand">
                        Log out ${user.username}
                      </button>
                    </form>`
                : html`<a href="/login" class="${button} py-1.5">Log in</a>`}
            </nav>
          </div>
        </header>
        <main class="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
          <h1 class="mb-8 font-display text-4xl font-extrabold tracking-tight">${title}</h1>
          ${body}
        </main>
        <footer class="mt-16 bg-pine-900 text-cream/80">
          <div class="mx-auto grid max-w-6xl gap-8 px-6 py-12 text-sm sm:grid-cols-3">
            <div>
              <p class="font-display text-xl font-extrabold text-cream">Trailhead<span class="text-rust">.</span></p>
              <p class="mt-2 max-w-xs">Kit for long days outside, tested on the hills of the Lake District since 2009.</p>
            </div>
            <div class="space-y-2">
              <p class="font-semibold text-cream">Help</p>
              <p>Delivery &amp; returns</p>
              <p>Repairs</p>
            </div>
            <div class="space-y-2">
              <p class="font-semibold text-cream">Newsletter</p>
              <p>Trip ideas and kit drops, once a month.</p>
              <a href="/unsubscribe" class="underline decoration-cream/30 underline-offset-4 hover:text-cream">Email preferences</a>
            </div>
          </div>
        </footer>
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

const PRODUCT_ORDER = { name: "name", price: "price_cents", newest: "id DESC" } as const;

app.get("/", async (c) => {
  const sort = c.req.query("sort");
  const order = sort && sort in PRODUCT_ORDER ? PRODUCT_ORDER[sort as keyof typeof PRODUCT_ORDER] : "id";
  const { results } = await c.env.DB.prepare(`SELECT id, name, tagline, emoji, category, price_cents FROM products ORDER BY ${order}`).all<{
    id: number;
    name: string;
    tagline: string;
    emoji: string;
    category: string;
    price_cents: number;
  }>();
  return c.html(
    layout(
      "Shop",
      c.get("user"),
      html`<section
          class="relative mb-12 overflow-hidden rounded-[2rem] bg-gradient-to-br from-pine-800 to-pine-600 px-10 py-14 text-cream"
        >
          <div class="max-w-2xl">
            <p class="text-sm font-semibold tracking-widest text-amber-200">Autumn collection</p>
            <h2 class="mt-3 font-display text-5xl font-extrabold leading-tight">Go further. Carry less.</h2>
            <p class="mt-4 text-cream/80">Lightweight kit, tested in Cumbrian weather, and repaired free for life.</p>
          </div>
          <div class="pointer-events-none absolute -right-6 -bottom-10 text-[11rem] opacity-90 select-none">🏕️</div>
        </section>
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          ${results.map(
            (p) => html`<a href="/products/${p.id}" class="group ${card} p-4 transition hover:-translate-y-1 hover:shadow-lg">
              ${tile(p.category, p.emoji)}
              <p class="mt-4 text-xs font-semibold tracking-wide text-rust">${p.category}</p>
              <p class="mt-1 font-semibold">${p.name}</p>
              <p class="mt-1 line-clamp-1 text-sm text-pine-900/60">${p.tagline}</p>
              <p class="mt-3 font-display text-lg font-extrabold">${gbp(p.price_cents)}</p>
            </a>`,
          )}
        </div>`,
    ),
  );
});

app.get("/login", (c) => {
  const next = safeNext(c.req.query("next"));
  return c.html(
    layout(
      "Log in",
      c.get("user"),
      html`<form method="post" action="/login?next=${encodeURIComponent(next)}" class="${card} max-w-md space-y-4">
        <p class="text-sm text-pine-900/70">Welcome back. Log in to see your orders and leave reviews.</p>
        <label class="block text-sm font-medium">Username <input name="username" class="${input} mt-1" /></label>
        <label class="block text-sm font-medium"
          >Password <input name="password" type="password" class="${input} mt-1"
        /></label>
        <button class="${button} w-full">Log in</button>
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
  if (!user) return c.html(layout("Log in", null, html`<div class="${card} max-w-md">
          <p class="font-medium text-rust">Wrong username or password.</p>
          <a href="/login" class="${button} mt-4">Try again</a>
        </div>`), 401);

  const token = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO sessions (token, user_id) VALUES (?, ?)").bind(token, user.id).run();
  setCookie(c, SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  // Send people back to the page that asked them to log in, e.g. a review form.
  return c.redirect(c.req.query("next") ?? "/");
});

app.post("/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.redirect("/");
});

app.get("/products/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const product = await c.env.DB.prepare(
    "SELECT id, name, description, tagline, emoji, category, price_cents FROM products WHERE id = ?",
  )
    .bind(id)
    .first<{
      id: number;
      name: string;
      description: string;
      tagline: string;
      emoji: string;
      category: string;
      price_cents: number;
    }>();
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
      html`<div class="-mt-6 mb-8 text-sm text-pine-900/60">
          <a href="/" class="hover:text-rust">Shop</a> / ${product.category}
        </div>
        <div class="grid gap-10 md:grid-cols-2">
          <div class="group">${tile(product.category, product.emoji, "lg")}</div>
          <div>
            <p class="text-sm font-semibold tracking-wide text-rust">${product.category}</p>
            <p class="mt-2 font-display text-2xl font-semibold">${product.tagline}</p>
            <p class="mt-4 leading-relaxed text-pine-900/75">${product.description}</p>
            <p class="mt-6 font-display text-4xl font-extrabold">${gbp(product.price_cents)}</p>
            <p class="mt-2 text-sm font-medium text-pine-600">● In stock, dispatched tomorrow</p>
            <button type="button" class="${button} mt-6 px-8 py-3 text-base">Add to basket</button>
          </div>
        </div>
        <section class="mt-16 max-w-2xl">
          <h2 class="font-display text-2xl font-extrabold">Reviews</h2>
          <div class="mt-4 space-y-3">
            ${comments.length === 0 ? html`<p class="text-sm text-pine-900/60">No reviews yet. Be the first.</p>` : ""}
            ${comments.map(
              (r) => html`<div class="${card} p-5">
                <p class="text-sm font-semibold">${r.username} <span class="text-amber-500">★★★★★</span></p>
                <p class="mt-1 text-pine-900/80">${raw(formatReview(r.body))}</p>
              </div>`,
            )}
          </div>
          ${c.get("user")
            ? html`<form method="post" action="/products/${product.id}/comments" class="mt-6 space-y-3">
                <textarea name="body" required rows="3" placeholder="How did it do out there?" class="${input}"></textarea>
                <button class="${button}">Add review</button>
              </form>`
            : html`<p class="mt-6 text-sm">
                <a href="/login?next=/products/${product.id}" class="font-semibold text-rust underline underline-offset-4">Log in</a>
                to leave a review.
              </p>`}
        </section>`,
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
        html`<form class="${card} max-w-md space-y-4">
          <p class="text-sm text-pine-900/70">Enter your address to stop receiving marketing emails.</p>
          <input name="email" type="email" required placeholder="you@example.com" class="${input}" />
          <button class="${button}">Unsubscribe</button>
        </form>`,
      ),
    );
  }
  return c.html(
    layout(
      "Unsubscribed",
      c.get("user"),
      html`<div class="${card} max-w-md">
        <p class="text-4xl">📭</p>
        <p class="mt-3"><strong>${email}</strong> won't receive any more marketing emails.</p>
        <a href="/" class="${button} mt-6">Back to the shop</a>
      </div>`,
    ),
  );
});

app.get("/search", async (c) => {
  const q = c.req.query("q") ?? "";
  // Match descriptions too, so "filter" finds the water filter.
  const { results } = q
    ? await c.env.DB.prepare(
        `SELECT id, name FROM products WHERE name LIKE '%${q}%' OR description LIKE '%${q}%' ORDER BY id`,
      ).all<{ id: number; name: string }>()
    : { results: [] };
  return c.html(
    layout(
      "Search",
      c.get("user"),
      html`<form class="flex max-w-xl gap-3">
          <input name="q" value="${q}" placeholder="Search the catalogue" class="${input} rounded-full" />
          <button class="${button}">Search</button>
        </form>
        ${q && results.length === 0 ? html`<p class="mt-6 text-pine-900/60">Nothing matched “${q}”.</p>` : ""}
        <ul class="mt-6 max-w-xl divide-y divide-sand overflow-hidden rounded-2xl border border-sand bg-white">
          ${results.map(
            (p) => html`<li>
              <a href="/products/${p.id}" class="flex items-center justify-between px-5 py-3 hover:bg-cream"
                >${p.name} <span class="text-rust">→</span></a
              >
            </li>`,
          )}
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
      html`<ul class="max-w-2xl space-y-3">
        ${results.map(
          (o) => html`<li>
            <a href="/orders/${o.id}" class="${card} flex items-center justify-between p-5 transition hover:shadow-md">
              <span><span class="font-semibold">Order ${o.id}</span> · ${o.quantity} × ${o.name}</span>
              <span class="rounded-full bg-pine-600/10 px-3 py-1 text-xs font-semibold text-pine-700">Delivered</span>
            </a>
          </li>`,
        )}
      </ul>`,
    ),
  );
});

app.get("/orders/:id", requireUser, async (c) => {
  const order = await c.env.DB.prepare(
    "SELECT o.id, o.quantity, o.shipping_address, p.name FROM orders o JOIN products p ON p.id = o.product_id WHERE o.id = ?",
  )
    // Order links in confirmation emails open the order directly.
    .bind(Number(c.req.param("id")))
    .first<{ id: number; quantity: number; shipping_address: string; name: string }>();
  if (!order) return c.notFound();
  return c.html(
    layout(
      `Order ${order.id}`,
      c.get("user"),
      html`<div class="${card} max-w-md space-y-2">
        <p class="text-lg font-semibold">${order.quantity} × ${order.name}</p>
        <p class="text-sm text-pine-900/70">Ships to ${order.shipping_address}</p>
        <p class="pt-2 text-sm font-medium text-pine-600">● Delivered</p>
      </div>`,
    ),
  );
});

// Used by the support team's spreadsheet import.
app.get("/admin/users/export", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, username, name, email, role FROM users ORDER BY id").all<User>();
  return c.json({ users: results });
});

app.get("/admin/users", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT username, name, email, role FROM users ORDER BY id").all<User>();
  return c.html(
    layout(
      "Users",
      c.get("user"),
      html`<table class="w-full overflow-hidden rounded-2xl border border-sand bg-white text-left text-sm">
        <thead class="bg-sand/60">
          <tr>
            <th class="px-4 py-3">Username</th>
            <th class="px-4 py-3">Name</th>
            <th class="px-4 py-3">Email</th>
            <th class="px-4 py-3">Role</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-sand">
          ${results.map(
            (u) => html`<tr>
              <td class="px-4 py-3 font-medium">${u.username}</td>
              <td class="px-4 py-3">${u.name}</td>
              <td class="px-4 py-3">${u.email}</td>
              <td class="px-4 py-3">${u.role}</td>
            </tr>`,
          )}
        </tbody>
      </table>`,
    ),
  );
});

export default app;
