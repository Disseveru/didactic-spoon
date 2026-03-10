import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

// Chain-specific addresses
const CHAIN_CONFIG: Record<string, {
  flashLoanAggregator: string;
  uniswapV3Router: string;
  weth: string;
  name: string;
}> = {
  arbitrum: {
    flashLoanAggregator: "0x1f882522DF99820dF8e586b6df8bAae2b91a782d",
    uniswapV3Router: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
    weth: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    name: "Arbitrum One",
  },
  base: {
    flashLoanAggregator: "0x619Ad2D02dBeE6ebA3CDbDA3F98430410e892882",
    uniswapV3Router: "0x2626664c2603336E57B271c5C0b26F421741e481",
    weth: "0x4200000000000000000000000000000000000006",
    name: "Base",
  },
  optimism: {
    flashLoanAggregator: "0x84E6b05A089d5677A702cF61dc14335b4bE5b282",
    uniswapV3Router: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
    weth: "0x4200000000000000000000000000000000000006",
    name: "Optimism",
  },
  polygon: {
    flashLoanAggregator: "0xB2A7F20D10A006B0bEA86Ce42F2524Fde5D6a0F4",
    uniswapV3Router: "0xE592427A0AEce92De3Edee1F18E0157C05861564",
    weth: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
    name: "Polygon",
  },
};

async function main() {
  const networkName = network.name;
  const chainConfig = CHAIN_CONFIG[networkName];

  if (!chainConfig) {
    throw new Error(`Unsupported network: ${networkName}`);
  }

  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);

  console.log(`\n🚀 Deploying FlashLiquidator on ${chainConfig.name}`);
  console.log(`   Deployer: ${deployer.address}`);
  console.log(`   Balance:  ${ethers.formatEther(balance)} ETH`);
  console.log(`   Flash Loan Aggregator: ${chainConfig.flashLoanAggregator}`);
  console.log(`   Uniswap V3 Router: ${chainConfig.uniswapV3Router}`);

  const FlashLiquidator = await ethers.getContractFactory("FlashLiquidator");
  const liquidator = await FlashLiquidator.deploy(
    chainConfig.flashLoanAggregator,
    chainConfig.uniswapV3Router,
    chainConfig.weth
  );

  await liquidator.waitForDeployment();
  const address = await liquidator.getAddress();

  console.log(`\n✅ FlashLiquidator deployed at: ${address}`);
  console.log(`   Owner: ${deployer.address}`);

  // Save deployment to file
  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentFile = path.join(deploymentsDir, `${networkName}.json`);
  const existingDeployments = fs.existsSync(deploymentFile)
    ? JSON.parse(fs.readFileSync(deploymentFile, "utf8"))
    : {};

  fs.writeFileSync(
    deploymentFile,
    JSON.stringify(
      {
        ...existingDeployments,
        FlashLiquidator: {
          address,
          deployer: deployer.address,
          deployedAt: new Date().toISOString(),
          flashLoanAggregator: chainConfig.flashLoanAggregator,
          uniswapV3Router: chainConfig.uniswapV3Router,
          weth: chainConfig.weth,
        },
      },
      null,
      2
    )
  );

  console.log(`\n📄 Deployment saved to: ${deploymentFile}`);
  console.log(`\n🔑 Add to your .env file:`);
  console.log(`   LIQUIDATOR_ADDRESS_${networkName.toUpperCase()}=${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
