// Standings and end-of-season settle-up math, shared by the Season Standings
// page and the Odds Board so they can never disagree about who owes what.
//
// Pages load this as standings.js?v=N. Bump N in index.html and season.html
// whenever this file changes - otherwise browsers holding the old copy run
// new pages against old code.

const DOLLARS_OWED_PER_LOSS = 10;

// One row per member who has any pick, best record first (most wins, then
// fewest losses). Rows carry member_id so payment status can be matched.
function buildLeaderboard(picks, nameById) {
  const stats = new Map();
  for (const p of picks) {
    if (!stats.has(p.member_id)) {
      stats.set(p.member_id, { member_id: p.member_id, name: nameById.get(p.member_id) || p.member_id, wins: 0, losses: 0, pushes: 0, pending: 0 });
    }
    const s = stats.get(p.member_id);
    if (p.result === "win") s.wins++;
    else if (p.result === "loss") s.losses++;
    else if (p.result === "push") s.pushes++;
    else s.pending++;
  }
  for (const s of stats.values()) s.owed = s.losses * DOLLARS_OWED_PER_LOSS;
  return [...stats.values()].sort((a, b) => b.wins - a.wins || a.losses - b.losses);
}

// End-of-season settle-up. Every loss puts $10 into one pot - including the
// winners' own losses. The top finishers split the whole pot by
// payoutShares (e.g. 50/30/20) and pay nothing in, so each winner receives
// their share minus what they'd otherwise have owed. That nets out to
// exactly what everyone else pays.
//
// Places go strictly by leaderboard order. A tie on a paid place isn't
// handled - check the standings by hand if two members ever finish level
// there.
function settleUp(leaderboard, season) {
  const shares = season.payoutShares || [];
  const paid = new Set(season.paid || []);
  const pot = leaderboard.reduce((sum, s) => sum + s.owed, 0);

  const rows = leaderboard.map((s, i) => {
    if (i < shares.length) {
      return { ...s, place: i + 1, winnings: Math.round(pot * shares[i]) - s.owed };
    }
    return { ...s, owes: s.owed, paid: paid.has(s.member_id) };
  });

  const payers = rows.filter(r => r.place == null);
  const unpaid = payers.filter(r => !r.paid && r.owes > 0);
  return {
    pot,
    rows,
    collected: payers.filter(r => r.paid).reduce((sum, r) => sum + r.owes, 0),
    outstanding: unpaid.reduce((sum, r) => sum + r.owes, 0),
    payerCount: payers.length,
    paidCount: payers.filter(r => r.paid).length,
    unpaid
  };
}

// Venmo link that opens a payment to payTo with the amount and note filled
// in (on a phone it opens the Venmo app). null if no Venmo is configured.
function venmoPayUrl(payTo, amount, note) {
  if (!payTo?.venmo) return null;
  const params = new URLSearchParams({ txn: "pay", amount: String(amount), note });
  return `https://venmo.com/${encodeURIComponent(payTo.venmo)}?${params}`;
}

function placeLabel(place) {
  return ["1st", "2nd", "3rd"][place - 1] || `${place}th`;
}

function placeMedal(place) {
  return ["\u{1F947}", "\u{1F948}", "\u{1F949}"][place - 1] || "";
}
