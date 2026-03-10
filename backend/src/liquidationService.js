import { ethers } from "ethers";
import { CHAINS } from "./config.js";

// FlashLoanLiquidator ABI (minimal for executeLiquidation)
const LIQUIDATOR_ABI = [
  "function executeLiquidation(address collateralAsset, address debtAsset, address user, uint256 debtToCover, bool receiveAToken, address swapTarget, bytes calldata swapData) external",
  "function owner() view returns (address)",
];

/**
 * Execute a flash loan liquidation on the specified chain
 */
export async function executeLiquidation({
  chain = "arbitrum",
  collateralAsset,
  debtAsset,
  user,
  debtToCover,
  receiveAToken = false,
  swapTarget = ethers.ZeroAddress,
  swapData = "0x",
}) {
  const chainConfig = CHAINS[chain];
  if (!chainConfig) throw new Error(`Unknown chain: ${chain}`);

  const contractAddress = chainConfig.liquidationContract;
  if (!contractAddress) {
    throw new Error(`No liquidation contract deployed on ${chain}. Run: npm run deploy:${chain} --workspace=contracts`);
  }

  const privateKey = process.env.WALLET_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("WALLET_PRIVATE_KEY not set in environment");
  }

  const provider = new ethers.JsonRpcProvider(chainConfig.rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);
  const contract = new ethers.Contract(contractAddress, LIQUIDATOR_ABI, wallet);

  // Verify we're the owner
  const owner = await contract.owner();
  if (owner.toLowerCase() !== wallet.address.toLowerCase()) {
    throw new Error(`Wallet ${wallet.address} is not the contract owner. Owner: ${owner}`);
  }

  const tx = await contract.executeLiquidation(
    collateralAsset,
    debtAsset,
    user,
    ethers.toBigInt(debtToCover),
    receiveAToken,
    swapTarget,
    swapData
  );

  const receipt = await tx.wait();
  return {
    success: true,
    txHash: receipt.hash,
    chain,
    gasUsed: receipt.gasUsed?.toString(),
  };
}

/**
 * Get wallet address from private key (for UI display)
 */
export function getWalletAddress() {
  const privateKey = process.env.WALLET_PRIVATE_KEY;
  if (!privateKey) return null;
  try {
    return new ethers.Wallet(privateKey).address;
  } catch {
    return null;
  }
}

/**
 * Get wallet balance on a chain
 */
export async function getWalletBalance(chain = "arbitrum") {
  const chainConfig = CHAINS[chain];
  const address = getWalletAddress();
  if (!address || !chainConfig) return null;

  const provider = new ethers.JsonRpcProvider(chainConfig.rpcUrl);
  const balance = await provider.getBalance(address);
  return {
    wei: balance.toString(),
    eth: ethers.formatEther(balance),
  };
}
