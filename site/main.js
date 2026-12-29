import {
  EDGE_API_BASE,
  VeklomActivityCue,
  getLocale,
  mountVeklomKit,
} from "./kit/veklom-ecosystem-kit.js";

const COPY = {
  "en-CA": {
    eyebrow: "VEKLOM INC. · CBCA #1846466-9 · ABIDE + APEX-JUDGE VERIFIER",
    title: 'Formal plan adjudication — <span class="vk-accent">Abide feasibility gates &amp; Apex-Judge verdicts.</span>',
    lead: "ReApex unifies the Abide deterministic Plan-IR runtime (ZK gateway, feasibility gate, VNP auth, RaftSlab M2M bridge) with the Apex-Judge dual-plane dossier adjudicator before autonomous plans execute.",
    ctaDemo: "Run ReApex Verifier ↓",
    ctaDl: "Download & Workspace",
    ctaJoin: "Sign Up & Join",
    demoKicker: "REAPEX DUAL-PLANE VERIFIER DEMO",
    demoSub: "Adjudicate Plan-IR invariants, Seked constraints & seal dossier on Cloudflare Edge",
    lblPlan: "Plan-IR Cartridge",
    lblQuorum: "Judge Quorum",
    btnAdj: "Adjudicate Plan-IR + Seal Edge",
    btnRej: "Test Infeasible Fallback (423)",
    outLabel: "Apex-Judge Verdict Dossier",
  },
  "fr-CA": {
    eyebrow: "VEKLOM INC. · LCSA #1846466-9 · VÉRIFICATEUR ABIDE + APEX-JUDGE",
    title: 'Arbitrage formel des plans — <span class="vk-accent">portails de faisabilité Abide et verdicts Apex-Judge.</span>',
    lead: "ReApex unifie l’environnement Plan-IR déterministe Abide (passerelle ZK, portail de faisabilité, auth VNP, pont RaftSlab) avec l’arbitre à double plan Apex-Judge avant toute exécution autonome.",
    ctaDemo: "Exécuter le vérificateur ReApex ↓",
    ctaDl: "Télécharger et démarrer",
    ctaJoin: "S’inscrire et adhérer",
    demoKicker: "DÉMO DU VÉRIFICATEUR DOUBLE PLAN REAPEX",
    demoSub: "Arbitrez les invariants Plan-IR, les contraintes Seked et scellez sur Edge",
    lblPlan: "Cartouche Plan-IR",
    lblQuorum: "Quorum d’arbitrage",
    btnAdj: "Arbitrer Plan-IR et sceller sur Edge",
    btnRej: "Tester un repli infaisable (423)",
    outLabel: "Dossier de verdict Apex-Judge",
  },
};

mountVeklomKit({
  header: "#vk-header",
  telemetry: "#vk-telemetry",
  downloads: "#vk-downloads",
  metering: "#vk-metering",
  monetization: "#vk-monetization",
  footer: "#vk-footer",
  activeProduct: "reapex",
  productLabel: "ReApex",
  repo: "reapex",
  packageName: "reapex (abide + apex-judge) · reapex.veklom.com",
  cliCommand: "git clone https://github.com/veklom-dev/reapex.git",
  quickstartCmd: "cd apex-judge && npm install && npm run build",
});

function syncCopy() {
  const c = COPY[getLocale()];
  const setText = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
  const setHtml = (id, v) => { const n = document.getElementById(id); if (n) n.innerHTML = v; };
  setText("p-eyebrow", c.eyebrow);
  setHtml("p-title", c.title);
  setText("p-lead", c.lead);
  setText("p-cta-demo", c.ctaDemo);
  setText("p-cta-dl", c.ctaDl);
  setText("p-cta-join", c.ctaJoin);
  setText("p-demo-kicker", c.demoKicker);
  setText("p-demo-sub", c.demoSub);
  setText("lbl-plan", c.lblPlan);
  setText("lbl-quorum", c.lblQuorum);
  setText("btn-adjudicate", c.btnAdj);
  setText("btn-reject", c.btnRej);
  setText("p-out-label", c.outLabel);
}

const cue = new VeklomActivityCue({
  kind: "authority",
  condition: "present",
  liveness: "healthy",
  showToken: true,
  container: document.getElementById("p-demo-cue"),
});
const outEl = document.getElementById("p-demo-out");

async function adjudicate(forceReject = false) {
  const plan = forceReject ? "downgrade-unbounded" : (document.getElementById("rx-plan")?.value || "rcpt-1421-ota");
  const quorum = document.getElementById("rx-quorum")?.value || "2of3";
  const infeasible = plan === "downgrade-unbounded";

  const dossier = {
    engine: "ReApex (Abide + Apex-Judge)",
    planIrCartridge: plan,
    quorum,
    sekedFeasibility: !infeasible,
    verdict: infeasible ? "REJECTED_HTTP_423_INFEASIBLE" : "ADJUDICATED_VERIFIED",
    costOnRejection: "$0.00",
  };
  cue.setState({ condition: "active", liveness: "healthy" });
  outEl.textContent = "Adjudicating Plan-IR dossier on Cloudflare Edge...";

  try {
    const res = await fetch(`${EDGE_API_BASE}/api/v1/fabric/offload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: [{ id: `reapex-${plan}`, payloadText: JSON.stringify(dossier), windowSize: 64 }] }),
    });
    const edgeData = await res.json();
    cue.setState({ condition: infeasible ? "failed" : res.ok ? "verified" : "degraded", liveness: "healthy" });
    outEl.textContent = JSON.stringify({
      httpStatus: infeasible ? 423 : res.status,
      dossier,
      edgeReceipt: edgeData?.items?.[0] ?? edgeData,
    }, null, 2);
  } catch (err) {
    cue.setState({ condition: "degraded", liveness: "waiting" });
    outEl.textContent = JSON.stringify({ dossier, edgeError: String(err) }, null, 2);
  }
}

document.getElementById("btn-adjudicate")?.addEventListener("click", () => adjudicate(false));
document.getElementById("btn-reject")?.addEventListener("click", () => adjudicate(true));
syncCopy();
window.addEventListener("veklom:langchange", syncCopy);
