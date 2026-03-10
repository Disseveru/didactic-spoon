import { config } from "dotenv";
import path from "path";

// Load .env (from workspace root when using npm run from root)
config({ path: path.resolve(process.cwd(), ".env") });

import { ethers } from "hardhat";

// Aave V3 PoolAddressesProvider addresses per chain
const ADDRESSES_PROVIDER: Record<string, string> = {
  arbitrum: "0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb",
  optimism: "0xa9776AB5905f82D1E210FD003Ab5789d2d9fbb363",
  polygon: "0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb",
  base: "0xe20fCBdBfFC4Dd138cE8b2E6FBb6CB49777ad64D",
};

async function main() {
  const network = (await ethers.provider.getNetwork()).name;
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  
  // Map chainId to network name for address lookup
  const chainIdToNetwork: Record<number, string> = {
    42161: "arbitrum",
    10: "optimism",
    137: "polygon",
    8453: "base",
  };

  const networkName = chainIdToNetwork[chainId] || "arbitrum";
  const addressesProvider = ADDRESSES_PROVIDER[networkName];

  if (!addressesProvider) {
    throw new Error(`No PoolAddressesProvider for chain ${chainId}`);
  }

  console.log(`Deploying FlashLoanLiquidator on ${networkName} (chainId: ${chainId})`);
  console.log(`Using PoolAddressesProvider: ${addressesProvider}`);

  const [deployer] = await ethers.getSigners();
  console.log(`Deployer: ${deployer.address}`);

  const FlashLoanLiquidator = await ethers.getContractFactory("FlashLoanLiquidator");
  const liquidator = await FlashLoanLiquidator.deploy(addressesProvider);
  await liquidator.waitForDeployment();

  const address = await liquidator.getAddress();
  console.log(`\nFlashLoanLiquidator deployed to: ${address}`);
  console.log(`\nAdd to your .env:`);
  console.log(`LIQUIDATION_CONTRACT_${networkName.toUpperCase()}=${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
