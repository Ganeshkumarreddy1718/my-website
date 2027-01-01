// worker.js receives messages from the contact form and emails them to you.
// The rest of the website is plain files and doesn't pass through here.

const reply = (status, message) => Response.json({ ok: status === 200, message }, { status });
const clean = (value, max) => String(value ?? '').trim().slice(0, max);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/contact') return new Response('Page not found', { status: 404 });
    if (request.method !== 'POST') return reply(405, 'Please use the contact form.');
    if (request.headers.get('Origin') !== url.origin) return reply(403, 'Please use the contact form on the website.');

    let data;
    try { data = await request.json(); } catch { return reply(400, 'That message could not be read.'); }

    // Real visitors never see or fill in this field, so only spam robots do
    if (data?.website) return reply(200, 'Thank you. Your message has been sent.');

    const name = clean(data?.name, 100).replace(/[\r\n]+/g, ' ');
    const email = clean(data?.email, 200);
    const message = clean(data?.message, 5000);
    if (!name || !message) return reply(400, 'Please fill in your name and message.');
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) return reply(400, 'Please check your email address.');

    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
      if (!success) return reply(429, 'That was a lot of messages. Please wait a minute and try again.');
    }

    try {
      await env.EMAIL.send({
        to: env.CONTACT_TO,
        from: 'contact@13062009.xyz',
        replyTo: email,
        subject: `Website message from ${name}`,
        text: `${message}\n\nFrom: ${name}\nEmail: ${email}\n\nSent from the contact form on ${url.host}`
      });
      return reply(200, 'Thank you. Your message has been sent.');
    } catch (error) {
      console.error('Contact form failed:', error.code, error.message);
      return reply(500, 'Your message could not be sent.');
    }
  }
};
