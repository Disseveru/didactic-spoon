/**
 * Aave V3 integration - check user positions and health factors
 * Uses Pool contract for on-chain data
 */
import { ethers } from "ethers";
import { CHAINS } from "./config.js";

const POOL_ABI = [
  "function getUserAccountData(address user) external view returns (uint256 totalCollateralBase, uint256 totalDebtBase, uint256 availableBorrowsBase, uint256 currentLiquidationThreshold, uint256 ltv, uint256 healthFactor)",
];

/**
 * Check if a user's Aave position is liquidatable (health factor < 1e18)
 */
export async function checkUserPosition(chain, userAddress) {
  const chainConfig = CHAINS[chain];
  if (!chainConfig?.aavePool) return null;

  const provider = new ethers.JsonRpcProvider(chainConfig.rpcUrl);
  const pool = new ethers.Contract(
    chainConfig.aavePool,
    POOL_ABI,
    provider
  );

  try {
    const data = await pool.getUserAccountData(userAddress);
    const [
      totalCollateralBase,
      totalDebtBase,
      availableBorrowsBase,
      currentLiquidationThreshold,
      ltv,
      healthFactor,
    ] = data;

    const healthFactorNum = Number(ethers.formatUnits(healthFactor, 18));
    const isLiquidatable = healthFactor > 0n && healthFactor < ethers.parseUnits("1", 18);

    return {
      totalCollateralBase: totalCollateralBase.toString(),
      totalDebtBase: totalDebtBase.toString(),
      availableBorrowsBase: availableBorrowsBase.toString(),
      currentLiquidationThreshold: currentLiquidationThreshold.toString(),
      ltv: ltv.toString(),
      healthFactor: healthFactor.toString(),
      healthFactorNum,
      isLiquidatable: Boolean(isLiquidatable),
    };
  } catch (e) {
    console.error("checkUserPosition:", e);
    return null;
  }
}
