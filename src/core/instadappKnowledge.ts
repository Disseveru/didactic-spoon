export const instadappKnowledge = [
  "Primary JavaScript SDK package: dsa-connect.",
  "Create spells with dsa.Spell().add({ connector, method, args }).",
  "Use INSTAPOOL-C on L2s to flashBorrowAndCast, then flashPayback in callback spells.",
  "Encode nested flash-loan callback calldata via dsa.instapool_v2.encodeFlashCastData(spells).",
  "L2 networks supported in this app: Arbitrum, Optimism, Base, Polygon.",
  "Safe execution model: dry-run first, then opt-in live mode with explicit env flags.",
  "Use resolvers/position feeds to detect unhealthy borrowers before triggering liquidation logic.",
];
