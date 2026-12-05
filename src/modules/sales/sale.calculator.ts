import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../utils/app-error.js';
import {
  assertDiscountUsable,
  computeDiscountAmount,
  type DiscountRule,
} from '../discounts/discount.calculator.js';

export interface SaleItemInput {
  productId: string;
  quantity: Prisma.Decimal;
  discountCode?: string;
  discountAmount?: Prisma.Decimal;
}

export interface PricedProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  costPrice: Prisma.Decimal;
  sellingPrice: Prisma.Decimal;
  isTrackInventory: boolean;
  isActive: boolean;
  tax: {
    rate: Prisma.Decimal;
    type: 'PERCENTAGE' | 'FIXED';
    isInclusive: boolean;
  } | null;
}

export interface AppliedDiscount {
  id: string;
  code: string;
  name: string;
}

export interface ResolvedItemDiscount {
  rule: DiscountRule;
  applied: AppliedDiscount;
}

export interface ResolvedOrderDiscount {
  rule: DiscountRule;
  applied: AppliedDiscount;
}

export interface PricedSaleItem {
  productId: string;
  productName: string;
  sku: string;
  barcode: string | null;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  costPrice: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  taxRate: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  lineSubtotal: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  trackInventory: boolean;
  discountId: string | null;
  discountCode: string | null;
  discountName: string | null;
}

export interface PricedSale {
  items: PricedSaleItem[];
  subtotal: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  orderDiscount: AppliedDiscount | null;
}

function taxForLine(
  net: Prisma.Decimal,
  quantity: Prisma.Decimal,
  tax: PricedProduct['tax'],
): { taxAmount: Prisma.Decimal; lineTotal: Prisma.Decimal; taxRate: Prisma.Decimal } {
  if (!tax) {
    return {
      taxAmount: new Prisma.Decimal(0),
      lineTotal: net,
      taxRate: new Prisma.Decimal(0),
    };
  }

  let taxAmount: Prisma.Decimal;

  if (tax.type === 'PERCENTAGE') {
    const rate = tax.rate.div(100);

    taxAmount = tax.isInclusive ? net.minus(net.div(rate.plus(1))) : net.mul(rate);
  } else {
    const fixedAmount = tax.rate.mul(quantity);
    taxAmount = tax.isInclusive ? (fixedAmount.gt(net) ? net : fixedAmount) : fixedAmount;
  }

  taxAmount = taxAmount.toDecimalPlaces(2);
  const lineTotal = tax.isInclusive ? net : net.plus(taxAmount);

  return { taxAmount, lineTotal, taxRate: tax.rate };
}

export function priceSale(input: {
  items: SaleItemInput[];
  products: Map<string, PricedProduct>;
  itemDiscounts: Map<string, ResolvedItemDiscount>;
  orderDiscount: ResolvedOrderDiscount | null;
  manualOrderDiscount: Prisma.Decimal | null;
  manualItemDiscounts: Map<string, Prisma.Decimal>;
}): PricedSale {
  if (input.items.length === 0) {
    throw new AppError(400, 'Sale must contain at least one item', 'EMPTY_SALE');
  }

  const lines = input.items.map((item) => {
    const product = input.products.get(item.productId);

    if (!product) {
      throw new AppError(400, 'Product does not exist', 'INVALID_PRODUCT');
    }

    if (!product.isActive) {
      throw new AppError(400, `Product ${product.sku} is inactive`, 'PRODUCT_INACTIVE');
    }

    if (item.quantity.lte(0)) {
      throw new AppError(400, 'Sale item quantity must be positive', 'INVALID_QUANTITY');
    }

    const lineSubtotal = item.quantity.mul(product.sellingPrice).toDecimalPlaces(2);
    let lineDiscount = new Prisma.Decimal(0);
    let appliedDiscount: AppliedDiscount | null = null;

    const resolved = input.itemDiscounts.get(item.productId);
    const manual = input.manualItemDiscounts.get(item.productId);

    if (resolved) {
      assertDiscountUsable(resolved.rule, lineSubtotal);
      lineDiscount = computeDiscountAmount(resolved.rule, lineSubtotal);
      appliedDiscount = resolved.applied;
    } else if (manual) {
      if (manual.gt(lineSubtotal)) {
        throw new AppError(400, 'Item discount cannot exceed the line amount', 'INVALID_DISCOUNT');
      }
      lineDiscount = manual.toDecimalPlaces(2);
    }

    const lineNet = lineSubtotal.minus(lineDiscount);

    return {
      item,
      product,
      lineSubtotal,
      lineDiscount,
      lineNet,
      appliedDiscount,
    };
  });

  const subtotal = lines
    .reduce((total, line) => total.plus(line.lineSubtotal), new Prisma.Decimal(0))
    .toDecimalPlaces(2);
  const totalLineNet = lines
    .reduce((total, line) => total.plus(line.lineNet), new Prisma.Decimal(0))
    .toDecimalPlaces(2);

  let orderDiscountAmount = new Prisma.Decimal(0);
  let appliedOrderDiscount: AppliedDiscount | null = null;

  if (input.orderDiscount) {
    assertDiscountUsable(input.orderDiscount.rule, subtotal);
    orderDiscountAmount = computeDiscountAmount(input.orderDiscount.rule, totalLineNet);
    appliedOrderDiscount = input.orderDiscount.applied;
  } else if (input.manualOrderDiscount) {
    if (input.manualOrderDiscount.gt(totalLineNet)) {
      throw new AppError(400, 'Order discount cannot exceed the sale amount', 'INVALID_DISCOUNT');
    }
    orderDiscountAmount = input.manualOrderDiscount.toDecimalPlaces(2);
  }

  let allocated = new Prisma.Decimal(0);
  const pricedItems: PricedSaleItem[] = [];

  lines.forEach((line, index) => {
    let allocation = new Prisma.Decimal(0);

    if (orderDiscountAmount.gt(0) && totalLineNet.gt(0)) {
      if (index === lines.length - 1) {
        allocation = orderDiscountAmount.minus(allocated);
      } else {
        allocation = orderDiscountAmount
          .mul(line.lineNet)
          .div(totalLineNet)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
      }

      if (allocation.gt(line.lineNet)) {
        allocation = line.lineNet;
      }

      if (allocation.lt(0)) {
        allocation = new Prisma.Decimal(0);
      }

      allocated = allocated.plus(allocation);
    }

    const netAfterOrderDiscount = line.lineNet.minus(allocation);
    const tax = taxForLine(netAfterOrderDiscount, line.item.quantity, line.product.tax);
    const totalDiscount = line.lineDiscount.plus(allocation);

    pricedItems.push({
      productId: line.product.id,
      productName: line.product.name,
      sku: line.product.sku,
      barcode: line.product.barcode,
      quantity: line.item.quantity,
      unitPrice: line.product.sellingPrice,
      costPrice: line.product.costPrice,
      discountAmount: totalDiscount.toDecimalPlaces(2),
      taxRate: tax.taxRate,
      taxAmount: tax.taxAmount,
      lineSubtotal: line.lineSubtotal,
      lineTotal: tax.lineTotal.toDecimalPlaces(2),
      trackInventory: line.product.isTrackInventory,
      discountId: line.appliedDiscount?.id ?? null,
      discountCode: line.appliedDiscount?.code ?? null,
      discountName: line.appliedDiscount?.name ?? null,
    });
  });

  const discountAmount = pricedItems
    .reduce((total, item) => total.plus(item.discountAmount), new Prisma.Decimal(0))
    .toDecimalPlaces(2);
  const taxAmount = pricedItems
    .reduce((total, item) => total.plus(item.taxAmount), new Prisma.Decimal(0))
    .toDecimalPlaces(2);
  const totalAmount = pricedItems
    .reduce((total, item) => total.plus(item.lineTotal), new Prisma.Decimal(0))
    .toDecimalPlaces(2);

  return {
    items: pricedItems,
    subtotal,
    discountAmount,
    taxAmount,
    totalAmount,
    orderDiscount: appliedOrderDiscount,
  };
}
