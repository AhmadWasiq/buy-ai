import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

/**
 * ProgressiveAgentMock — Chat-first Consumer Agent with Full Intent Cards
 *
 * Based on the technical vision: A chat-first interface where users talk naturally.
 * For each request, opens a **full Intent Card** with **collapsible parts**:
 * - Essentials (What/Where/When) - expanded by default
 * - People & Notes - collapsed by default
 * - Provider (normalized offers with radio selection) - collapsed by default
 * - Options & Payment (save payment toggle, promo, add-ons) - collapsed by default
 * - Summary (final review + confirm) - collapsed by default
 *
 * Features progressive disclosure, keyboard-friendly UX, and deterministic state transitions.
 * This is a mock implementation showcasing the core interaction model.
 */

const PLACES = [
  { id: "home", label: "Home", address: "12 Rue de Rivoli, Paris" },
  { id: "work", label: "Work", address: "Campus Jussieu, Paris" },
  { id: "lyon", label: "Lyon", address: "Lyon Part-Dieu" },
  { id: "cdg", label: "CDG Airport", address: "Roissy CDG" },
];

// Mock normalized offers matching the API spec from readme
const MOCK_OFFERS = {
  ride: [
    {
      id: "offer_uber_001",
      providerId: "uber",
      providerName: "Uber",
      total: 48.5,
      currency: "EUR",
      etaMin: 12,
      policy: "Free cancel <2 min",
      lockExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 min lock
      rawPayload: { /* provider-specific data */ }
    },
    {
      id: "offer_bolt_001",
      providerId: "bolt",
      providerName: "Bolt",
      total: 42.0,
      currency: "EUR",
      etaMin: 8,
      policy: "Free cancel <1 min",
      lockExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      rawPayload: { /* provider-specific data */ }
    },
    {
      id: "offer_lyft_001",
      providerId: "lyft",
      providerName: "Lyft",
      total: 45.5,
      currency: "EUR",
      etaMin: 15,
      policy: "Free cancel <3 min",
      lockExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      rawPayload: { /* provider-specific data */ }
    }
  ],
  food: [
    {
      id: "offer_ubereats_001",
      providerId: "ubereats",
      providerName: "Uber Eats",
      total: 24.5,
      currency: "EUR",
      etaMin: 25,
      policy: "Free cancel <5 min",
      lockExpiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 min lock
      rawPayload: { /* provider-specific data */ }
    },
    {
      id: "offer_deliveroo_001",
      providerId: "deliveroo",
      providerName: "Deliveroo",
      total: 22.0,
      currency: "EUR",
      etaMin: 30,
      policy: "Free cancel <10 min",
      lockExpiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      rawPayload: { /* provider-specific data */ }
    }
  ],
  train: [
    {
      id: "offer_sncf_001",
      providerId: "sncf",
      providerName: "SNCF",
      total: 85.0,
      currency: "EUR",
      etaMin: 120,
      policy: "Refundable up to 30 min before",
      lockExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 min lock
      rawPayload: { /* provider-specific data */ }
    }
  ]
};

function detectIntentFromTextSimple(text) {
  if (!text) return null;
  const t = text.toLowerCase();
  const checks = [
    { k: "ride", words: ["uber", "ride", "taxi", "bolt", "lyft"] },
    { k: "food", words: ["food", "eat", "pizza", "sushi", "ubereats", "deliveroo", "doordash"] },
    { k: "train", words: ["train", "sncf", "eurostar"] },
    { k: "event", words: ["event", "concert", "ticket"] },
    { k: "bill", words: ["bill", "pay", "invoice", "edf", "orange"] },
    { k: "appointment", words: ["doctor", "dentist", "appointment", "doctolib", "zocdoc"] },
    { k: "shipping", words: ["ship", "package", "ups", "dhl", "fedex"] },
  ];
  for (let i = 0; i < checks.length; i++) {
    for (let j = 0; j < checks[i].words.length; j++) {
      if (t.indexOf(checks[i].words[j]) !== -1) return checks[i].k;
    }
  }
  return null;
}

function simpleTimeParse(text) {
  if (!text) return null;
  const lower = text.toLowerCase();
  if (lower.indexOf("now") !== -1 || lower.indexOf("asap") !== -1) return new Date().toISOString();
  // look for token that looks like HH:MM or H
  const tokens = text.split(" ");
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i].trim();
    if (tok.indexOf(":") !== -1) {
      const parts = tok.split(":");
      const h = Number(parts[0]);
      const m = Number(parts[1] || 0);
      if (!isNaN(h)) {
        const d = new Date(); d.setHours(h, isNaN(m) ? 0 : m, 0, 0); return d.toISOString();
      }
    }
    // single number token
    if (!isNaN(Number(tok)) && Number(tok) > 0 && Number(tok) < 24) {
      const d = new Date(); d.setHours(Number(tok), 0, 0, 0); return d.toISOString();
    }
  }
  return null;
}

function formatSummary(intent) {
  if (!intent) return "";
  const lines = [];
  if (intent.what) lines.push(intent.what);
  if (intent.whereFrom) lines.push(`From: ${intent.whereFrom}`);
  if (intent.whereTo) lines.push(`To: ${intent.whereTo}`);
  if (intent.where && !intent.whereFrom && !intent.whereTo) lines.push(`Where: ${intent.where}`);
  if (intent.when) lines.push(`When: ${new Date(intent.when).toLocaleString()}`);
  if (intent.people) lines.push(`People: ${intent.people}`);
  if (intent.provider) lines.push(`Provider: ${intent.provider}`);
  if (intent.price) lines.push(`Price: €${Number(intent.price).toFixed(2)}`);
  if (intent.note) lines.push(`Note: ${intent.note}`);
  return lines.join(" • ");
}

// Simulate offer refresh (like the API would do)
function refreshOffersForIntent(intent) {
  if (!intent || !intent.type || !MOCK_OFFERS[intent.type]) return [];

  // Simulate API delay and normalization
  return MOCK_OFFERS[intent.type].map(offer => ({
    ...offer,
    intentId: intent.id || 'mock_intent_id',
    // Refresh lock timers
    lockExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
  }));
}

function Section({ title, subtitle, collapsed, onToggle, done, required, children }) {
  return (
    <div className="border-b border-slate-100 py-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="text-sm font-semibold">{title}</div>
            {done && <div className="text-xs text-emerald-600">✓</div>}
            {required && !done && <div className="text-xs text-amber-600">*</div>}
          </div>
          {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggle}
            className="text-xs text-slate-600 hover:text-slate-800 transition-colors"
          >
            {collapsed ? "Open" : "Collapse"}
          </button>
        </div>
      </div>
      {!collapsed && <div className="mt-3 space-y-3">{children}</div>}
    </div>
  );
}

export default function ProgressiveAgentMock() {
  const [messages, setMessages] = useState([
    { role: "agent", text: "Hi — I'm your consumer agent. Tell me what you want to do naturally (e.g., 'ride to airport now', 'order pizza', 'book train to Lyon')." },
  ]);
  const [input, setInput] = useState("");
  const [activeIntent, setActiveIntent] = useState(null); // Following readme terminology: "intent"
  const [availableOffers, setAvailableOffers] = useState([]); // Normalized offers from API
  const [sectionsCollapsed, setSectionsCollapsed] = useState({
    essentials: false, // Progressive disclosure: essentials open by default
    people: true,
    provider: true,
    options: true,
    summary: true
  });
  const [activity, setActivity] = useState([]); // Receipts/activity feed
  const [isLoadingOffers, setIsLoadingOffers] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus?.(); }, [activeIntent]);

  // Simulate WebSocket push for real-time offer updates
  useEffect(() => {
    if (activeIntent && availableOffers.length > 0) {
      const interval = setInterval(() => {
        // Simulate offer updates (price changes, lock expiry)
        setAvailableOffers(offers => offers.map(offer => ({
          ...offer,
          lockExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
        })));
      }, 30000); // Update every 30 seconds
      return () => clearInterval(interval);
    }
  }, [activeIntent, availableOffers.length]);

  function pushMessage(role, text) { setMessages((m) => [...m, { role, text }]); }

  function startIntentFromUserText(text) {
    const intentType = detectIntentFromTextSimple(text) || "generic";
    const newIntent = {
      id: `intent_${Date.now()}`,
      userId: "user_42",
      type: intentType,
      what: text,
      status: "draft",
      createdAt: new Date().toISOString()
    };
    setActiveIntent(newIntent);
    setSectionsCollapsed({ essentials: false, people: true, provider: true, options: true, summary: true });
    pushMessage("user", text);
    pushMessage("agent", `I understand you want to ${text}. Let me create an intent card for this.`);
  }

  function handleSend() {
    if (!input.trim()) return;
    if (!activeIntent) {
      startIntentFromUserText(input.trim());
      setInput("");
      return;
    }

    // Fill intent slots progressively based on what's missing
    const intent = { ...activeIntent };
    if (!intent.what) {
      intent.what = input.trim();
    } else if (!intent.whereFrom && !intent.whereTo && !intent.where) {
      // Parse location from text
      const low = input.toLowerCase();
      if (low.indexOf("home") !== -1) intent.whereFrom = "Home";
      else if (low.indexOf("work") !== -1) intent.whereFrom = "Work";
      else if (low.indexOf("cdg") !== -1 || low.indexOf("airport") !== -1) intent.whereTo = "CDG Airport";
      else if (low.indexOf("lyon") !== -1) intent.whereTo = "Lyon";
      else intent.where = input.trim();
    } else if (!intent.when) {
      const t = simpleTimeParse(input);
      intent.when = t || input.trim();
    } else if (!intent.people) {
      intent.people = input.trim();
    } else {
      intent.note = (intent.note ? intent.note + ' — ' : '') + input.trim();
    }

    setActiveIntent(intent);
    pushMessage("user", input.trim());

    // Agent acknowledgments for better UX
    if (intent.what && !intent._ack_what) {
      pushMessage("agent", `Got it — "${intent.what}".`);
      intent._ack_what = true;
    } else if ((intent.whereFrom || intent.whereTo || intent.where) && !intent._ack_where) {
      const location = intent.whereFrom || intent.whereTo || intent.where;
      pushMessage("agent", `Location set: ${location}.`);
      intent._ack_where = true;
    } else if (intent.when && !intent._ack_when) {
      pushMessage("agent", `Scheduled for: ${new Date(intent.when).toLocaleString()}.`);
      intent._ack_when = true;
    } else if (intent.people && !intent._ack_people) {
      pushMessage("agent", `Added ${intent.people}.`);
      intent._ack_people = true;
    } else if (intent.note && !intent._ack_note) {
      pushMessage("agent", `Note added.`);
      intent._ack_note = true;
    }

    setActiveIntent(intent);
    setInput("");

    // Auto-refresh offers when essentials are complete
    if (intent.what && (intent.whereFrom || intent.whereTo || intent.where) && intent.when) {
      refreshOffers();
    }
  }

  function toggleSection(k) { setSectionsCollapsed((s) => ({ ...s, [k]: !s[k] })); }
  function updateIntent(partial) { setActiveIntent((c) => ({ ...(c || {}), ...partial })); }

  function refreshOffers() {
    if (!activeIntent) return;

    setIsLoadingOffers(true);
    pushMessage("agent", "Fetching latest offers...");

    // Simulate API call delay
    setTimeout(() => {
      const offers = refreshOffersForIntent(activeIntent);
      setAvailableOffers(offers);
      setIsLoadingOffers(false);

      if (offers.length > 0) {
        pushMessage("agent", `Found ${offers.length} offers. Check the Provider section!`);
        setSectionsCollapsed(s => ({ ...s, provider: false }));
      } else {
        pushMessage("agent", "No offers available for this intent type.");
      }
    }, 1000);
  }

  function selectOffer(offer) {
    updateIntent({
      provider: offer.providerName,
      providerId: offer.providerId,
      price: offer.total,
      policy: offer.policy
    });
    pushMessage("agent", `Selected ${offer.providerName} - €${offer.total} (${offer.policy}).`);
    setSectionsCollapsed((s) => ({ ...s, provider: false, summary: false }));
  }

  function confirmIntent() {
    if (!activeIntent) return;

    // Create receipt matching the API spec from readme
    const receipt = {
      id: `rcpt_${Date.now()}`,
      intentId: activeIntent.id,
      userId: activeIntent.userId,
      providerId: activeIntent.providerId || 'mock_provider',
      amount: activeIntent.price || 0,
      currency: "EUR",
      status: "confirmed",
      paymentReference: `stripe_pi_mock_${Date.now()}`,
      createdAt: new Date().toISOString(),
      ...activeIntent
    };

    setActivity((a) => [receipt, ...a]);
    pushMessage("agent", `Confirmed and executed: ${formatSummary(activeIntent)}`);

    // Reset for next interaction
    setActiveIntent(null);
    setAvailableOffers([]);
    setSectionsCollapsed({ essentials: false, people: true, provider: true, options: true, summary: true });
  }

  function cancelIntent() {
    pushMessage("agent", "Okay — canceled the intent.");
    setActiveIntent(null);
    setAvailableOffers([]);
  }

  return (
    <div className="flex flex-col h-screen max-w-3xl mx-auto p-4 gap-4">
      <div className="flex-1 overflow-y-auto space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`max-w-[85%] p-2 rounded-xl ${m.role === 'user' ? 'bg-blue-600 text-white self-end ml-auto' : 'bg-white text-slate-800 self-start'}`}>
            {m.text}
          </div>
        ))}

        {activeIntent && (
          <div className="sticky bottom-4">
            <Card>
              <CardContent>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-lg font-semibold">
                      {activeIntent.type ? activeIntent.type.toUpperCase() : 'Intent'} Card
                    </div>
                    <div className="text-xs text-slate-500">
                      Full intent card with progressive parts — chat-first consumer agent
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={cancelIntent} variant="outline" className="text-sm">Cancel</Button>
                    <Button
                      onClick={confirmIntent}
                      disabled={!activeIntent.provider}
                      className="bg-emerald-600 text-white text-sm disabled:opacity-50"
                    >
                      Confirm & Execute
                    </Button>
                  </div>
                </div>

                <Section
                  title="Essentials"
                  subtitle="What • Where • When"
                  collapsed={sectionsCollapsed.essentials}
                  onToggle={() => toggleSection('essentials')}
                  done={activeIntent.what && (activeIntent.whereFrom || activeIntent.whereTo || activeIntent.where) && activeIntent.when}
                  required={true}
                >
                  <div className="grid gap-3 md:grid-cols-3">
                    <div>
                      <div className="text-xs text-slate-500">What</div>
                      <Input
                        value={activeIntent.what || ''}
                        onChange={(e) => updateIntent({ what: e.target.value })}
                        placeholder="e.g., Ride to airport, Pizza delivery"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <div className="text-xs text-slate-500">Where</div>
                      <div className="grid gap-2 md:grid-cols-2">
                        <div>
                          <Input
                            value={activeIntent.whereFrom || ''}
                            onChange={(e) => updateIntent({ whereFrom: e.target.value })}
                            placeholder="From (e.g., Home, Work)"
                          />
                        </div>
                        <div>
                          <Input
                            value={activeIntent.whereTo || ''}
                            onChange={(e) => updateIntent({ whereTo: e.target.value })}
                            placeholder="To (e.g., CDG Airport, Lyon)"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="text-xs text-slate-500 mb-2">When</div>
                    <input
                      type="datetime-local"
                      value={activeIntent.when ? activeIntent.when.slice(0,16) : ''}
                      onChange={(e) => updateIntent({ when: e.target.value })}
                      className="w-full rounded-md border px-2 py-1"
                    />
                  </div>

                  <div className="mt-3 flex gap-2 flex-wrap">
                    <button
                      onClick={() => { updateIntent({ when: new Date().toISOString() }); pushMessage('agent', 'Set to now.'); }}
                      className="rounded-full border px-3 py-1 text-sm hover:bg-slate-50"
                    >
                      Now
                    </button>
                    <button
                      onClick={() => { const d = new Date(); d.setMinutes(d.getMinutes() + 30); updateIntent({ when: d.toISOString() }); pushMessage('agent', 'Set to in 30 min.'); }}
                      className="rounded-full border px-3 py-1 text-sm hover:bg-slate-50"
                    >
                      In 30m
                    </button>
                    <button
                      onClick={() => { updateIntent({ whereFrom: 'Home' }); pushMessage('agent', 'Set pickup to Home.'); }}
                      className="rounded-full border px-3 py-1 text-sm hover:bg-slate-50"
                    >
                      From Home
                    </button>
                    <button
                      onClick={() => { updateIntent({ whereTo: 'Home' }); pushMessage('agent', 'Set destination to Home.'); }}
                      className="rounded-full border px-3 py-1 text-sm hover:bg-slate-50"
                    >
                      To Home
                    </button>
                    <button
                      onClick={() => { updateIntent({ whereTo: 'CDG Airport' }); pushMessage('agent', 'Set destination to CDG Airport.'); }}
                      className="rounded-full border px-3 py-1 text-sm hover:bg-slate-50"
                    >
                      To CDG
                    </button>
                  </div>
                </Section>

                <Section
                  title="People & Notes"
                  subtitle="Who • Extra instructions"
                  collapsed={sectionsCollapsed.people}
                  onToggle={() => toggleSection('people')}
                  done={!!activeIntent.note || !!activeIntent.people}
                >
                  <div className="grid gap-3">
                    <div>
                      <div className="text-xs text-slate-500">People</div>
                      <Input
                        placeholder="You, Sara, Alex..."
                        value={activeIntent.people || ''}
                        onChange={(e) => updateIntent({ people: e.target.value })}
                      />
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Notes</div>
                      <Input
                        placeholder="Extra instructions (large suitcase, priority pickup, etc.)"
                        value={activeIntent.note || ''}
                        onChange={(e) => updateIntent({ note: e.target.value })}
                      />
                    </div>
                  </div>
                </Section>

                <Section
                  title="Provider"
                  subtitle="Normalized offers with price locks"
                  collapsed={sectionsCollapsed.provider}
                  onToggle={() => toggleSection('provider')}
                  done={!!activeIntent.provider}
                  required={true}
                >
                  <div className="space-y-3">
                    {isLoadingOffers && (
                      <div className="text-center py-4">
                        <div className="text-sm text-slate-500">Fetching latest offers...</div>
                      </div>
                    )}

                    {!isLoadingOffers && availableOffers.length === 0 && activeIntent && (
                      <div className="text-center py-4">
                        <div className="text-sm text-slate-500 mb-2">No offers available yet.</div>
                        <Button onClick={refreshOffers} variant="outline" size="sm">
                          Refresh Offers
                        </Button>
                      </div>
                    )}

                    {availableOffers.map((offer) => {
                      const isSelected = activeIntent.provider === offer.providerName;
                      const lockTimeLeft = Math.max(0, Math.floor((new Date(offer.lockExpiresAt) - new Date()) / 1000 / 60));

                      return (
                        <div
                          key={offer.id}
                          className={`rounded-lg border p-3 cursor-pointer transition-all ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-50'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                          onClick={() => selectOffer(offer)}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <div className="font-medium">{offer.providerName}</div>
                                {isSelected && <div className="text-xs text-emerald-600">✓</div>}
                              </div>
                              <div className="text-sm text-slate-600 mt-1">
                                €{offer.total} • {offer.etaMin} min ETA
                              </div>
                              <div className="text-xs text-slate-500 mt-1">
                                {offer.policy}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-semibold text-emerald-600">
                                €{offer.total}
                              </div>
                              <div className={`text-xs ${lockTimeLeft > 0 ? 'text-amber-600' : 'text-red-600'}`}>
                                {lockTimeLeft > 0 ? `${lockTimeLeft}m lock` : 'Lock expired'}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {availableOffers.length > 0 && (
                      <div className="flex gap-2 mt-3">
                        <Button onClick={refreshOffers} variant="outline" size="sm" disabled={isLoadingOffers}>
                          Refresh
                        </Button>
                        <div className="text-xs text-slate-500 flex-1 text-right">
                          Prices update every 30s
                        </div>
                      </div>
                    )}
                  </div>
                </Section>

                <Section
                  title="Options & Payment"
                  subtitle="Payment preferences • Promo codes"
                  collapsed={sectionsCollapsed.options}
                  onToggle={() => toggleSection('options')}
                  done={!!activeIntent.price && !!activeIntent.provider}
                >
                  <div className="grid gap-3">
                    <div>
                      <div className="text-xs text-slate-500">Payment Method</div>
                      <select
                        value={activeIntent.paymentMethod || ''}
                        onChange={(e) => updateIntent({ paymentMethod: e.target.value })}
                        className="w-full rounded-md border px-2 py-1"
                      >
                        <option value="">Choose payment method</option>
                        <option value="card_****4242">•••• •••• •••• 4242</option>
                        <option value="card_****8888">•••• •••• •••• 8888</option>
                        <option value="paypal">PayPal</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!!activeIntent.savePayment}
                        onChange={(e) => updateIntent({ savePayment: e.target.checked })}
                      />
                      <span className="text-sm">Save payment method for future use</span>
                    </label>
                    <div>
                      <div className="text-xs text-slate-500">Promo Code (optional)</div>
                      <Input
                        value={activeIntent.promoCode || ''}
                        onChange={(e) => updateIntent({ promoCode: e.target.value })}
                        placeholder="SUMMER2024"
                      />
                    </div>
                    {activeIntent.provider && (
                      <div className="bg-slate-50 p-3 rounded-lg">
                        <div className="text-xs text-slate-500 mb-1">Selected Provider</div>
                        <div className="font-medium">{activeIntent.provider}</div>
                        <div className="text-sm text-emerald-600 font-semibold">
                          €{activeIntent.price} • {activeIntent.policy}
                        </div>
                      </div>
                    )}
                  </div>
                </Section>

                <Section
                  title="Summary"
                  subtitle="Review and confirm transaction"
                  collapsed={sectionsCollapsed.summary}
                  onToggle={() => toggleSection('summary')}
                  done={activeIntent.provider && activeIntent.price}
                  required={true}
                >
                  <div className="space-y-3">
                    <div className="text-sm text-slate-700">
                      {formatSummary(activeIntent)}
                    </div>

                    {activeIntent.provider && activeIntent.price && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                        <div className="flex justify-between items-center">
                          <div>
                            <div className="font-medium text-emerald-800">Ready to execute</div>
                            <div className="text-sm text-emerald-600">
                              {activeIntent.provider} • €{activeIntent.price}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold text-emerald-800">
                              €{activeIntent.price}
                            </div>
                            <div className="text-xs text-emerald-600">
                              {activeIntent.paymentMethod ? 'Payment ready' : 'Payment needed'}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSectionsCollapsed({
                            essentials: false,
                            people: false,
                            provider: false,
                            options: false,
                            summary: false
                          });
                          pushMessage('agent', 'Expanded all parts for editing.');
                        }}
                      >
                        Edit All
                      </Button>
                      <Button
                        className="bg-emerald-600 text-white"
                        onClick={confirmIntent}
                        disabled={!activeIntent.provider || !activeIntent.price}
                      >
                        Confirm & Execute Transaction
                      </Button>
                    </div>
                  </div>
                </Section>

              </CardContent>
            </Card>
          </div>
        )}

        <div>
          <div className="text-sm font-semibold mb-3">Activity Feed (Receipts)</div>
          <div className="space-y-3">
            {activity.length === 0 && (
              <div className="text-center py-6 text-slate-500">
                <div className="text-sm">No transactions yet</div>
                <div className="text-xs">Confirm an intent to see receipts here</div>
              </div>
            )}
            {activity.map((receipt) => (
              <div key={receipt.id} className="rounded-lg border p-4 bg-white shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="font-medium text-slate-800">
                      {receipt.what || receipt.type?.toUpperCase()}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {receipt.provider} • {receipt.paymentReference}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-emerald-600">
                      €{receipt.amount}
                    </div>
                    <div className={`text-xs px-2 py-1 rounded-full ${
                      receipt.status === 'confirmed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-800'
                    }`}>
                      {receipt.status}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-500 mb-2">
                  {formatSummary(receipt)}
                </div>
                <div className="text-xs text-slate-400">
                  {new Date(receipt.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      <div className="flex gap-2">
        <Input ref={inputRef} placeholder="Ask me anything..." value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} />
        <Button onClick={handleSend}>Send</Button>
      </div>
    </div>
  );
}
