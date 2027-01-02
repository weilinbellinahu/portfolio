// 站内收款：弹出付款框，不离开网站。
// CLE 填 Stripe 的「可公开密钥」（pk_live_…）。留空 = 还没开通，「Commander」照旧走邮件
const PAIEMENT = { CLE: "pk_live_51UscpuHhI4aBkMBNF7ZWiMK8kcTWPC53b2BpmZ4byUAcnSntIJjNnj7X2x8aoMPvzm0gc76mNwYwYzVY8SnKtLoN00g0IlWhhF", API: "https://boutique-paiement.weilin-bellina-hu.workers.dev" };
(() => {
  const C = Object.assign(PAIEMENT, window.PAIEMENT_TEST), RANGE = "commande-weilin";
  const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  const css = `#pay{margin:auto;width:min(94vw,560px);max-height:94dvh;border:0;border-radius:6px;padding:0;background:#fff;color:var(--ink)}
#pay::backdrop{background:#1a1a1ab3}#pay .tete{position:sticky;top:0;z-index:1;display:flex;justify-content:space-between;align-items:center;background:#fff;border-bottom:1px solid var(--line);padding:8px 8px 8px 22px}
#pay h2{font-size:18px;font-weight:bold}#pay .corps{padding:20px 22px 26px}#pay .corps>*+*{margin-top:16px}
#pay .x{border:0;background:none;color:var(--ink);font-size:26px;width:44px;height:44px;padding:0;cursor:pointer}
#pay label{display:block;font-size:15px;line-height:1.45}#pay label.case{display:flex;gap:12px;align-items:flex-start}#pay .case input{width:22px;height:22px;flex:none;accent-color:var(--red)}
#pay select{display:block;width:100%;font:inherit;font-size:16px;min-height:46px;margin-top:6px;padding:0 10px;border:1px solid var(--ink);border-radius:3px;background:#fff;color:var(--ink)}
#pay .ok{display:block;width:100%;min-height:50px;border:0;border-radius:3px;background:var(--red);color:#fff;font:inherit;font-weight:bold;cursor:pointer;text-align:center;text-decoration:none;padding:13px}
#pay .ok[disabled]{opacity:.55;cursor:default}#pay .err{color:var(--red)}#pay ul{list-style:none}#pay li{border-top:1px solid var(--line)}#pay li a{display:flex;justify-content:space-between;gap:14px;padding:13px 0}#pay small{color:var(--muted)}
.retrouver{display:block;font:inherit;font-size:15px;background:none;border:0;color:var(--ink);text-decoration:underline;cursor:pointer;padding:14px 0;margin-top:14px}`;
  let form, dlg, corps, titre, tour = 0;
  const lire = () => { try { const c = JSON.parse(localStorage.getItem(RANGE)); return c && Date.now() - c.t < 30 * 864e5 ? c.id : null; } catch { return null; } };
  const garder = id => { try { localStorage.setItem(RANGE, JSON.stringify({ id, t: Date.now() })); } catch {} };

  async function appel(chemin, corpsReq) {
    let r;
    try { r = await fetch(C.API + chemin, corpsReq && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpsReq) }); }
    catch { throw new Error("Pas de connexion. Réessayez dans un instant."); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erreur || "Une erreur est survenue.");
    return d;
  }
  const charger = () => window.Stripe ? Promise.resolve() : new Promise((ok, non) => document.head.append(el("script", { src: "https://js.stripe.com/endive/stripe.js", onload: ok, onerror: () => non(new Error("Le module de paiement ne se charge pas. Désactivez votre bloqueur, puis réessayez.")) })));

  function fermer() { tour++; form?.destroy(); form = null; }
  function boite(t, ...k) {
    if (!dlg) {
      titre = el("h2", { id: "pay-t" }); corps = el("div", { className: "corps" });
      dlg = el("dialog", { id: "pay" }, el("div", { className: "tete" }, titre, el("button", { type: "button", className: "x", textContent: "×", ariaLabel: "Fermer", onclick: () => dlg.close() })), corps);
      dlg.setAttribute("aria-labelledby", "pay-t"); dlg.addEventListener("close", fermer); document.body.append(dlg);
    }
    titre.textContent = t; corps.replaceChildren(...k); if (!dlg.open) dlg.showModal();
  }

  // 付款后：等 Stripe 确认，再给下载链接
  async function fini(id, essais = 8) {
    const moi = ++tour;
    boite("Un instant", el("p", { textContent: "Je vérifie votre paiement…" }));
    try {
      let c;
      for (let i = 0; i < essais; i++) { c = await appel("/commande?id=" + id); if (c.payee || moi !== tour) break; await new Promise(r => setTimeout(r, 1500)); }
      if (moi !== tour) return;
      if (!c.payee) return boite("Paiement en attente", el("p", { textContent: "Votre paiement n'est pas encore confirmé. Ne payez pas une deuxième fois : fermez cette fenêtre et revenez dans quelques minutes, ou écrivez-moi." }));
      const k = [];
      if (c.fichiers.length) k.push(el("p", { textContent: "Vos fichiers sont prêts :" }),
        el("ul", {}, ...c.fichiers.map(x => el("li", {}, el("a", { href: `${C.API}/fichier?id=${id}&f=${encodeURIComponent(x.f)}` }, el("span", { textContent: x.nom }), el("small", { textContent: format(x.f) }))))),
        el("p", {}, el("small", { textContent: "Vous pouvez les retrouver sur cette page pendant 30 jours, avec ce même appareil." })));
      if (c.expiree) k.push(el("p", { textContent: "Le délai de téléchargement est passé. Écrivez-moi, je vous renvoie vos fichiers." }));
      if (c.postal) k.push(el("p", { textContent: "Je prépare vos stickers et je les envoie par la poste à l'adresse indiquée." }));
      boite("Merci !", ...k);
    } catch (e) { if (moi === tour) boite("Paiement reçu ?", el("p", { className: "err", textContent: e.message }), el("button", { className: "ok", textContent: "Vérifier à nouveau", onclick: () => fini(id) })); }
  }
  const format = f => f.includes("fond_ecran") ? "Fond d'écran" : f.replace(/\.\w+$/, "").split("_").pop().replace("x", " × ").replace("cm", " cm").replaceAll(".", ",") + (f.endsWith("pdf") ? " · PDF" : "");

  // panier : { articles:[{id,q}], total (centimes), postal:bool, port:{FR,EU} (textes), vider() }
  function ouvrir(p) {
    const err = el("p", { className: "err", role: "alert" }), ok = el("button", { type: "button", className: "ok", textContent: "Continuer vers le paiement" });
    let pays, accord;
    const k = [];
    if (p.postal) { pays = el("select", {}, el("option", { value: "FR", textContent: "France · " + p.port.FR }), el("option", { value: "EU", textContent: "Autre pays d'Europe · " + p.port.EU })); k.push(el("label", {}, "Livraison", pays)); }
    else { accord = el("input", { type: "checkbox" }); k.push(el("label", { className: "case" }, accord, el("span", { textContent: "Je demande à recevoir mes fichiers tout de suite après le paiement et je renonce à mon droit de rétractation de 14 jours." }))); }
    ok.onclick = async () => {
      err.textContent = "";
      if (accord && !accord.checked) { err.textContent = "Cochez la case pour continuer."; accord.focus(); return; }
      ok.disabled = true; ok.textContent = "Un instant…"; const moi = ++tour;
      try {
        await charger();
        const s = await appel("/session", { articles: p.articles, total: p.total, pays: pays?.value, accord: accord?.checked });
        const f = await window.Stripe(C.CLE).createEmbeddedCheckoutPage({ fetchClientSecret: async () => s.secret, onComplete: () => { form?.destroy(); form = null; garder(s.id); p.vider(); retrouver(); fini(s.id); } });
        if (moi !== tour) return f.destroy();
        form = f; const zone = el("div"); boite("Paiement", zone); f.mount(zone);
      } catch (e) { if (moi === tour) { err.textContent = e.message; } }
      finally { ok.disabled = false; ok.textContent = "Continuer vers le paiement"; }
    };
    boite("Votre commande", ...k, err, ok);
  }
  function retrouver() {
    const id = lire(), n = document.querySelector(".note");
    if (!id || !n || document.querySelector(".retrouver")) return;
    n.after(el("button", { type: "button", className: "retrouver", textContent: "Retrouver ma dernière commande", onclick: () => fini(id, 1) }));
  }
  C.actif = !!C.CLE;
  if (C.actif) {
    document.head.append(el("style", { textContent: css }));
    // 开通后，把「会打开邮箱」的说明换成站内付款的说明
    document.querySelectorAll("[data-paye]").forEach(e => e.textContent = e.dataset.paye);
    retrouver();
  }
  C.ouvrir = ouvrir;
})();
