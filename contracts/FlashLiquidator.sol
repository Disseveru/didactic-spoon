// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IInstaFlashLoanAggregator {
    function flashLoan(
        address[] memory tokens_,
        uint256[] memory amts_,
        uint256 route_,
        bytes memory data_,
        bytes memory extraData_
    ) external;
}

interface IFluidVault {
    function liquidate(
        uint256 debtAmt_,
        uint256 colPerUnitDebt_,
        address to_,
        bool absorb_
    ) external payable returns (uint256 actualDebtAmt_, uint256 actualColAmt_);
}

interface IUniswapV3Router {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    struct ExactInputParams {
        bytes path;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
    }

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
    function exactInput(ExactInputParams calldata params) external payable returns (uint256 amountOut);
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}

/**
 * @title FlashLiquidator
 * @notice Executes flash loan liquidations on Instadapp Fluid vaults
 * @dev Uses Instadapp's Flash Loan Aggregator for zero-capital liquidations
 */
contract FlashLiquidator is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public constant ETH_ADDR = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;

    IInstaFlashLoanAggregator public immutable flashLoanAggregator;
    IUniswapV3Router public immutable swapRouter;
    address public immutable weth;

    struct LiquidationParams {
        address vault;
        address debtToken;
        address collateralToken;
        uint256 debtAmt;
        uint256 colPerUnitDebt;
        bool absorb;
        uint256 route;
        bool useMultiHop;
        bytes swapPath;
        uint24 poolFee;
        uint256 minProfit;
    }

    event LiquidationExecuted(
        address indexed vault,
        address indexed debtToken,
        address indexed collateralToken,
        uint256 debtLiquidated,
        uint256 collateralReceived,
        uint256 profit,
        uint256 timestamp
    );

    event FundsWithdrawn(address indexed token, uint256 amount, address indexed to);

    constructor(
        address _flashLoanAggregator,
        address _swapRouter,
        address _weth
    ) Ownable(msg.sender) {
        flashLoanAggregator = IInstaFlashLoanAggregator(_flashLoanAggregator);
        swapRouter = IUniswapV3Router(_swapRouter);
        weth = _weth;
    }

    /**
     * @notice Initiates a flash loan liquidation
     * @param params Liquidation parameters including vault, amounts, swap path
     */
    function executeLiquidation(LiquidationParams calldata params) external onlyOwner nonReentrant {
        require(params.vault != address(0), "Invalid vault");
        require(params.debtToken != address(0), "Invalid debt token");
        require(params.debtAmt > 0, "Invalid debt amount");

        address[] memory tokens = new address[](1);
        uint256[] memory amts = new uint256[](1);
        tokens[0] = params.debtToken;
        amts[0] = params.debtAmt;

        bytes memory data = abi.encode(params);

        flashLoanAggregator.flashLoan(
            tokens,
            amts,
            params.route,
            data,
            bytes("")
        );
    }

    /**
     * @notice Flash loan callback - executes the liquidation logic
     * @dev Called by the flash loan aggregator after transferring funds
     */
    function executeOperation(
        address[] calldata tokens,
        uint256[] calldata amounts,
        uint256[] calldata premiums,
        address initiator,
        bytes calldata params
    ) external returns (bool) {
        require(msg.sender == address(flashLoanAggregator), "Unauthorized caller");
        require(initiator == address(this), "Invalid initiator");

        LiquidationParams memory liqParams = abi.decode(params, (LiquidationParams));

        uint256 debtBalance = IERC20(tokens[0]).balanceOf(address(this));
        require(debtBalance >= amounts[0], "Insufficient flash loan received");

        // Approve vault to spend debt tokens
        IERC20(tokens[0]).forceApprove(liqParams.vault, amounts[0]);

        // Execute liquidation on Fluid vault
        IFluidVault vault = IFluidVault(liqParams.vault);
        (uint256 actualDebtAmt, uint256 actualColAmt) = vault.liquidate(
            liqParams.debtAmt,
            liqParams.colPerUnitDebt,
            address(this),
            liqParams.absorb
        );

        uint256 debtTokenReceived;

        if (liqParams.collateralToken == liqParams.debtToken) {
            // Same token - no swap needed
            debtTokenReceived = actualColAmt;
        } else if (liqParams.collateralToken == ETH_ADDR) {
            // Received native ETH - wrap to WETH then swap
            IWETH(weth).deposit{value: actualColAmt}();
            debtTokenReceived = _swapTokens(
                weth,
                tokens[0],
                actualColAmt,
                amounts[0] + premiums[0] + liqParams.minProfit,
                liqParams.useMultiHop,
                liqParams.swapPath,
                liqParams.poolFee
            );
        } else {
            // ERC20 collateral - swap back to debt token
            debtTokenReceived = _swapTokens(
                liqParams.collateralToken,
                tokens[0],
                actualColAmt,
                amounts[0] + premiums[0] + liqParams.minProfit,
                liqParams.useMultiHop,
                liqParams.swapPath,
                liqParams.poolFee
            );
        }

        uint256 totalOwed = amounts[0] + premiums[0];
        require(debtTokenReceived >= totalOwed, "Liquidation not profitable");

        // Approve flash loan aggregator to reclaim funds
        IERC20(tokens[0]).forceApprove(msg.sender, totalOwed);

        // Calculate profit and send to owner
        uint256 profit = IERC20(tokens[0]).balanceOf(address(this)) - totalOwed;
        if (profit > 0) {
            // Revert approval to just what's needed
            IERC20(tokens[0]).forceApprove(msg.sender, 0);
            IERC20(tokens[0]).forceApprove(msg.sender, totalOwed);
            IERC20(tokens[0]).safeTransfer(owner(), profit);
        }

        emit LiquidationExecuted(
            liqParams.vault,
            tokens[0],
            liqParams.collateralToken,
            actualDebtAmt,
            actualColAmt,
            profit,
            block.timestamp
        );

        return true;
    }

    /**
     * @dev Swaps collateral tokens back to debt tokens via Uniswap V3
     */
    function _swapTokens(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        bool useMultiHop,
        bytes memory swapPath,
        uint24 poolFee
    ) internal returns (uint256 amountOut) {
        IERC20(tokenIn).forceApprove(address(swapRouter), amountIn);

        if (useMultiHop && swapPath.length > 0) {
            amountOut = swapRouter.exactInput(
                IUniswapV3Router.ExactInputParams({
                    path: swapPath,
                    recipient: address(this),
                    amountIn: amountIn,
                    amountOutMinimum: minAmountOut
                })
            );
        } else {
            amountOut = swapRouter.exactInputSingle(
                IUniswapV3Router.ExactInputSingleParams({
                    tokenIn: tokenIn,
                    tokenOut: tokenOut,
                    fee: poolFee,
                    recipient: address(this),
                    amountIn: amountIn,
                    amountOutMinimum: minAmountOut,
                    sqrtPriceLimitX96: 0
                })
            );
        }

        IERC20(tokenIn).forceApprove(address(swapRouter), 0);
    }

    /**
     * @notice Withdraw any ERC20 or ETH from the contract (rescue function)
     */
    function withdrawToken(address token, uint256 amount) external onlyOwner {
        if (token == ETH_ADDR) {
            uint256 bal = address(this).balance;
            uint256 withdrawAmt = amount == 0 ? bal : amount;
            payable(owner()).transfer(withdrawAmt);
            emit FundsWithdrawn(token, withdrawAmt, owner());
        } else {
            uint256 bal = IERC20(token).balanceOf(address(this));
            uint256 withdrawAmt = amount == 0 ? bal : amount;
            IERC20(token).safeTransfer(owner(), withdrawAmt);
            emit FundsWithdrawn(token, withdrawAmt, owner());
        }
    }

    receive() external payable {}
}
