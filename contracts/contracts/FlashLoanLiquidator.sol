// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IPoolAddressesProvider} from "@aave/core-v3/contracts/interfaces/IPoolAddressesProvider.sol";
import {IPool} from "@aave/core-v3/contracts/interfaces/IPool.sol";
import {IFlashLoanSimpleReceiver} from "@aave/core-v3/contracts/flashloan/interfaces/IFlashLoanSimpleReceiver.sol";
import {IERC20} from "@aave/core-v3/contracts/dependencies/openzeppelin/contracts/IERC20.sol";
import {SafeERC20} from "@aave/core-v3/contracts/dependencies/openzeppelin/contracts/SafeERC20.sol";

/**
 * @title FlashLoanLiquidator
 * @notice Executes Aave V3 liquidations using flash loans - no upfront capital required
 * @dev Profits from liquidation bonus go to the initiator (msg.sender)
 * Optimized for L2 chains (Arbitrum, Optimism, Polygon) for low gas
 */
contract FlashLoanLiquidator is IFlashLoanSimpleReceiver {
    using SafeERC20 for IERC20;

    IPoolAddressesProvider public immutable ADDRESSES_PROVIDER;
    IPool public immutable POOL;
    address public owner;

    struct LiquidationParams {
        address collateralAsset;
        address debtAsset;
        address user;        // Position owner to liquidate
        uint256 debtToCover;
        bool receiveAToken;
        address swapTarget;  // DEX/aggregator for collateral -> debt swap
        bytes swapData;     // Encoded swap calldata
    }

    event LiquidationExecuted(
        address indexed user,
        address collateralAsset,
        address debtAsset,
        uint256 debtCovered,
        uint256 collateralReceived,
        uint256 profit
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor(IPoolAddressesProvider provider) {
        ADDRESSES_PROVIDER = provider;
        POOL = IPool(provider.getPool());
        owner = msg.sender;
    }

    /**
     * @notice Initiate a flash loan liquidation
     * @param collateralAsset The collateral to receive from liquidation
     * @param debtAsset The debt to repay (flash loan asset)
     * @param user The borrower with unhealthy position
     * @param debtToCover Amount of debt to repay
     * @param receiveAToken If true, receive aTokens; if false, underlying
     * @param swapTarget Address of swap contract (0x if no swap needed - e.g. same asset)
     * @param swapData Encoded swap parameters for collateral -> debt conversion
     */
    function executeLiquidation(
        address collateralAsset,
        address debtAsset,
        address user,
        uint256 debtToCover,
        bool receiveAToken,
        address swapTarget,
        bytes calldata swapData
    ) external onlyOwner {
        bytes memory params = abi.encode(
            LiquidationParams({
                collateralAsset: collateralAsset,
                debtAsset: debtAsset,
                user: user,
                debtToCover: debtToCover,
                receiveAToken: receiveAToken,
                swapTarget: swapTarget,
                swapData: swapData
            })
        );

        POOL.flashLoanSimple(address(this), debtAsset, debtToCover, params, 0);
    }

    /**
     * @notice Aave V3 flash loan callback
     */
    function executeOperation(
        address asset,
        uint256 amount,
        uint256 premium,
        address initiator,
        bytes calldata params
    ) external override returns (bool) {
        require(msg.sender == address(POOL), "Caller must be pool");
        require(initiator == address(this), "Invalid initiator");

        LiquidationParams memory liqParams = abi.decode(params, (LiquidationParams));

        // Execute liquidation - repay debt, receive collateral
        POOL.liquidationCall(
            liqParams.collateralAsset,
            liqParams.debtAsset,
            liqParams.user,
            liqParams.debtToCover,
            liqParams.receiveAToken
        );

        uint256 collateralBalance = IERC20(liqParams.collateralAsset).balanceOf(address(this));

        // If we need to swap collateral to debt token (when they differ)
        if (liqParams.collateralAsset != asset && liqParams.swapTarget != address(0)) {
            IERC20(liqParams.collateralAsset).safeApprove(liqParams.swapTarget, collateralBalance);
            (bool success, ) = liqParams.swapTarget.call(liqParams.swapData);
            require(success, "Swap failed");
        }

        // Approve pool for repayment (amount + 0.05% fee)
        uint256 amountOwed = amount + premium;
        IERC20(asset).safeApprove(address(POOL), amountOwed);

        // Transfer any excess (profit) to initiator
        uint256 finalBalance = IERC20(asset).balanceOf(address(this));
        if (finalBalance > amountOwed) {
            IERC20(asset).safeTransfer(owner, finalBalance - amountOwed);
        }

        // Transfer any leftover collateral to owner
        uint256 leftoverCollateral = IERC20(liqParams.collateralAsset).balanceOf(address(this));
        if (leftoverCollateral > 0) {
            IERC20(liqParams.collateralAsset).safeTransfer(owner, leftoverCollateral);
        }

        return true;
    }

    /**
     * @notice Transfer ownership (e.g. to new Phantom wallet)
     */
    function transferOwnership(address newOwner) external onlyOwner {
        owner = newOwner;
    }

    /**
     * @notice Rescue stuck tokens
     */
    function rescueTokens(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(owner, amount);
    }
}
