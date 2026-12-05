const errorResponses = {
  400: { $ref: '#/components/responses/BadRequest' },
  401: { $ref: '#/components/responses/Unauthorized' },
  403: { $ref: '#/components/responses/Forbidden' },
  404: { $ref: '#/components/responses/NotFound' },
  409: { $ref: '#/components/responses/Conflict' },
  429: { $ref: '#/components/responses/TooManyRequests' },
  500: { $ref: '#/components/responses/InternalError' },
};

const bearerSecurity = [{ bearerAuth: [] }];

const idParameter = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};

const listParameters = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  {
    name: 'limit',
    in: 'query',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
  },
  { name: 'search', in: 'query', schema: { type: 'string', maxLength: 200 } },
  { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
  { name: 'isActive', in: 'query', schema: { type: 'boolean' } },
];

const dataResponse = (schema: string) => ({
  description: 'Successful response',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['data'],
        properties: { data: { $ref: `#/components/schemas/${schema}` } },
      },
    },
  },
});

const listResponse = (schema: string) => ({
  description: 'Paginated response',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['data', 'meta'],
        properties: {
          data: { type: 'array', items: { $ref: `#/components/schemas/${schema}` } },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
    },
  },
});

interface ResourceOptions {
  resource: string;
  tag: string;
  name: string;
  schema: string;
  input: string;
  activate?: boolean;
  extraListParameters?: unknown[];
}

function resourcePaths(options: ResourceOptions): Record<string, unknown> {
  const base = `/api/v1/${options.resource}`;
  const item = `${base}/{id}`;

  const paths: Record<string, unknown> = {
    [base]: {
      get: {
        tags: [options.tag],
        summary: `List ${options.name}`,
        security: bearerSecurity,
        parameters: [...listParameters, ...(options.extraListParameters ?? [])],
        responses: { 200: listResponse(options.schema), ...errorResponses },
      },
      post: {
        tags: [options.tag],
        summary: `Create ${options.name}`,
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: `#/components/schemas/${options.input}` } },
          },
        },
        responses: { 201: dataResponse(options.schema), ...errorResponses },
      },
    },
    [item]: {
      get: {
        tags: [options.tag],
        summary: `Get ${options.name}`,
        security: bearerSecurity,
        parameters: [idParameter],
        responses: { 200: dataResponse(options.schema), ...errorResponses },
      },
      patch: {
        tags: [options.tag],
        summary: `Update ${options.name}`,
        security: bearerSecurity,
        parameters: [idParameter],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: `#/components/schemas/${options.input}` } },
          },
        },
        responses: { 200: dataResponse(options.schema), ...errorResponses },
      },
      delete: {
        tags: [options.tag],
        summary: `Delete ${options.name}`,
        security: bearerSecurity,
        parameters: [idParameter],
        responses: { 204: { description: 'Deleted' }, ...errorResponses },
      },
    },
  };

  if (options.activate) {
    paths[`${item}/activate`] = {
      post: {
        tags: [options.tag],
        summary: `Activate ${options.name}`,
        security: bearerSecurity,
        parameters: [idParameter],
        responses: { 200: dataResponse(options.schema), ...errorResponses },
      },
    };
    paths[`${item}/deactivate`] = {
      post: {
        tags: [options.tag],
        summary: `Deactivate ${options.name}`,
        security: bearerSecurity,
        parameters: [idParameter],
        responses: { 200: dataResponse(options.schema), ...errorResponses },
      },
    };
  }

  return paths;
}

const scalar = (type: string, extra: Record<string, unknown> = {}) => ({ type, ...extra });
const nullableString = (maxLength = 500) => scalar('string', { maxLength, nullable: true });

const timestamps = {
  createdAt: scalar('string', { format: 'date-time' }),
  updatedAt: scalar('string', { format: 'date-time' }),
};

const resourceSchemas = {
  StoreInput: {
    type: 'object',
    required: ['name', 'code'],
    properties: {
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(2000),
      phone: nullableString(30),
      email: scalar('string', { format: 'email', nullable: true }),
      address: nullableString(500),
      city: nullableString(100),
      country: nullableString(100),
      logo: nullableString(500),
      isActive: scalar('boolean'),
    },
  },
  Store: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      description: nullableString(2000),
      phone: nullableString(30),
      email: nullableString(254),
      address: nullableString(500),
      city: nullableString(100),
      country: nullableString(100),
      logo: nullableString(500),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  UserInput: {
    type: 'object',
    required: ['name', 'username', 'email', 'password', 'roleIds'],
    properties: {
      name: scalar('string', { maxLength: 150 }),
      username: scalar('string', { maxLength: 50 }),
      email: scalar('string', { format: 'email' }),
      password: scalar('string', { minLength: 12, maxLength: 128 }),
      phone: nullableString(30),
      isActive: scalar('boolean'),
      defaultStoreId: scalar('string', { format: 'uuid', nullable: true }),
      roleIds: { type: 'array', items: scalar('string', { format: 'uuid' }), minItems: 1 },
      storeIds: { type: 'array', items: scalar('string', { format: 'uuid' }) },
    },
  },
  User: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      username: scalar('string'),
      email: scalar('string', { format: 'email' }),
      phone: nullableString(30),
      isActive: scalar('boolean'),
      lastLoginAt: scalar('string', { format: 'date-time', nullable: true }),
      defaultStoreId: scalar('string', { format: 'uuid', nullable: true }),
      roles: { type: 'array', items: { $ref: '#/components/schemas/RoleRef' } },
      permissions: { type: 'array', items: scalar('string') },
      stores: { type: 'array', items: { $ref: '#/components/schemas/StoreRef' } },
      ...timestamps,
    },
  },
  RoleRef: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      code: scalar('string'),
      name: scalar('string'),
    },
  },
  StoreRef: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      code: scalar('string'),
      name: scalar('string'),
    },
  },
  RoleInput: {
    type: 'object',
    required: ['name', 'code'],
    properties: {
      name: scalar('string', { maxLength: 100 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(500),
    },
  },
  Role: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      description: nullableString(500),
      isSystem: scalar('boolean'),
      permissions: { type: 'array', items: { $ref: '#/components/schemas/Permission' } },
      ...timestamps,
    },
  },
  PermissionInput: {
    type: 'object',
    required: ['name', 'code', 'module'],
    properties: {
      name: scalar('string', { maxLength: 120 }),
      code: scalar('string', { example: 'products.create' }),
      module: scalar('string', { maxLength: 50 }),
      description: nullableString(500),
    },
  },
  Permission: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      module: scalar('string'),
      description: nullableString(500),
      ...timestamps,
    },
  },
  CustomerInput: {
    type: 'object',
    required: ['code', 'name'],
    properties: {
      code: scalar('string', { maxLength: 50 }),
      name: scalar('string', { maxLength: 150 }),
      phone: nullableString(30),
      email: scalar('string', { format: 'email', nullable: true }),
      address: nullableString(500),
      city: nullableString(100),
      country: nullableString(100),
      taxNumber: nullableString(50),
      notes: nullableString(2000),
      isWalkIn: scalar('boolean'),
      isActive: scalar('boolean'),
    },
  },
  Customer: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      code: scalar('string'),
      name: scalar('string'),
      phone: nullableString(30),
      email: nullableString(254),
      address: nullableString(500),
      city: nullableString(100),
      country: nullableString(100),
      taxNumber: nullableString(50),
      notes: nullableString(2000),
      isWalkIn: scalar('boolean'),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  SupplierInput: {
    type: 'object',
    required: ['code', 'name'],
    properties: {
      code: scalar('string', { maxLength: 50 }),
      name: scalar('string', { maxLength: 150 }),
      contactPerson: nullableString(150),
      phone: nullableString(30),
      email: scalar('string', { format: 'email', nullable: true }),
      address: nullableString(500),
      city: nullableString(100),
      country: nullableString(100),
      taxNumber: nullableString(50),
      notes: nullableString(2000),
      isActive: scalar('boolean'),
    },
  },
  Supplier: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      code: scalar('string'),
      name: scalar('string'),
      contactPerson: nullableString(150),
      phone: nullableString(30),
      email: nullableString(254),
      address: nullableString(500),
      city: nullableString(100),
      country: nullableString(100),
      taxNumber: nullableString(50),
      notes: nullableString(2000),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  CategoryInput: {
    type: 'object',
    required: ['name', 'code'],
    properties: {
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(2000),
      parentId: scalar('string', { format: 'uuid', nullable: true }),
      image: nullableString(500),
      isActive: scalar('boolean'),
    },
  },
  Category: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      description: nullableString(2000),
      parentId: scalar('string', { format: 'uuid', nullable: true }),
      image: nullableString(500),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  BrandInput: {
    type: 'object',
    required: ['name', 'code'],
    properties: {
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(2000),
      image: nullableString(500),
      isActive: scalar('boolean'),
    },
  },
  Brand: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      description: nullableString(2000),
      image: nullableString(500),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  UnitInput: {
    type: 'object',
    required: ['name', 'abbreviation', 'code'],
    properties: {
      name: scalar('string', { maxLength: 100 }),
      abbreviation: scalar('string', { maxLength: 20 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(2000),
      isActive: scalar('boolean'),
    },
  },
  Unit: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      abbreviation: scalar('string'),
      code: scalar('string'),
      description: nullableString(2000),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  ProductInput: {
    type: 'object',
    required: ['name', 'sku', 'categoryId', 'unitId', 'costPrice', 'sellingPrice'],
    properties: {
      name: scalar('string', { maxLength: 200 }),
      sku: scalar('string', { maxLength: 100 }),
      barcode: nullableString(100),
      description: nullableString(4000),
      image: nullableString(500),
      categoryId: scalar('string', { format: 'uuid' }),
      brandId: scalar('string', { format: 'uuid', nullable: true }),
      unitId: scalar('string', { format: 'uuid' }),
      taxId: scalar('string', { format: 'uuid', nullable: true }),
      costPrice: scalar('string', { example: '2.50' }),
      sellingPrice: scalar('string', { example: '4.00' }),
      isTrackInventory: scalar('boolean'),
      isActive: scalar('boolean'),
    },
  },
  Product: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      sku: scalar('string'),
      barcode: nullableString(100),
      description: nullableString(4000),
      image: nullableString(500),
      categoryId: scalar('string', { format: 'uuid' }),
      brandId: scalar('string', { format: 'uuid', nullable: true }),
      unitId: scalar('string', { format: 'uuid' }),
      taxId: scalar('string', { format: 'uuid', nullable: true }),
      costPrice: scalar('string', { example: '2.50' }),
      sellingPrice: scalar('string', { example: '4.00' }),
      isTrackInventory: scalar('boolean'),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  TaxInput: {
    type: 'object',
    required: ['name', 'code', 'rate', 'type'],
    properties: {
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      rate: scalar('string', { example: '12.5' }),
      type: scalar('string', { enum: ['PERCENTAGE', 'FIXED'] }),
      description: nullableString(2000),
      isInclusive: scalar('boolean'),
      isActive: scalar('boolean'),
    },
  },
  Tax: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      rate: scalar('string', { example: '12.5000' }),
      type: scalar('string', { enum: ['PERCENTAGE', 'FIXED'] }),
      description: nullableString(2000),
      isInclusive: scalar('boolean'),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  SettingsUpdate: {
    type: 'object',
    required: ['settings'],
    properties: {
      settings: {
        type: 'object',
        additionalProperties: true,
        example: { 'app.name': 'Coffee POS', 'app.currency': 'USD' },
      },
    },
  },
  SettingsView: {
    type: 'object',
    properties: {
      global: { type: 'object', additionalProperties: true },
      store: { type: 'object', additionalProperties: true },
      effective: { type: 'object', additionalProperties: true },
    },
  },
  AuditLog: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      userId: scalar('string', { format: 'uuid', nullable: true }),
      storeId: scalar('string', { format: 'uuid', nullable: true }),
      action: scalar('string'),
      module: scalar('string'),
      entityType: nullableString(100),
      entityId: nullableString(100),
      details: { type: 'object', additionalProperties: true, nullable: true },
      ipAddress: nullableString(100),
      createdAt: scalar('string', { format: 'date-time' }),
    },
  },
  WarehouseInput: {
    type: 'object',
    required: ['storeId', 'name', 'code'],
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(2000),
      address: nullableString(500),
      isDefault: scalar('boolean'),
      isActive: scalar('boolean'),
    },
  },
  Warehouse: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      storeId: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      description: nullableString(2000),
      address: nullableString(500),
      isDefault: scalar('boolean'),
      isActive: scalar('boolean'),
      store: { $ref: '#/components/schemas/StoreRef' },
      ...timestamps,
    },
  },
  UserRef: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      username: scalar('string'),
    },
  },
  Stock: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      productId: scalar('string', { format: 'uuid' }),
      quantity: scalar('string', { example: '12.0000' }),
      reservedQuantity: scalar('string', { example: '0.0000' }),
      availableQuantity: scalar('string', { example: '12.0000' }),
      product: { $ref: '#/components/schemas/Product' },
      warehouse: { $ref: '#/components/schemas/Warehouse' },
      ...timestamps,
    },
  },
  StockProductView: {
    type: 'object',
    properties: {
      product: { $ref: '#/components/schemas/Product' },
      stocks: { type: 'array', items: { $ref: '#/components/schemas/Stock' } },
      totals: {
        type: 'object',
        properties: {
          quantity: scalar('string'),
          reservedQuantity: scalar('string'),
          availableQuantity: scalar('string'),
        },
      },
    },
  },
  StockMovement: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      productId: scalar('string', { format: 'uuid' }),
      type: scalar('string', {
        enum: [
          'PURCHASE',
          'SALE',
          'SALE_RETURN',
          'PURCHASE_RETURN',
          'TRANSFER_IN',
          'TRANSFER_OUT',
          'ADJUSTMENT_IN',
          'ADJUSTMENT_OUT',
          'OPENING_STOCK',
          'STOCK_COUNT',
        ],
      }),
      quantity: scalar('string', { example: '-2.0000' }),
      beforeQuantity: scalar('string', { example: '15.0000' }),
      afterQuantity: scalar('string', { example: '13.0000' }),
      referenceType: nullableString(50),
      referenceId: nullableString(100),
      note: nullableString(2000),
      createdBy: scalar('string', { format: 'uuid' }),
      user: { $ref: '#/components/schemas/UserRef' },
      product: { $ref: '#/components/schemas/Product' },
      warehouse: { $ref: '#/components/schemas/Warehouse' },
      createdAt: scalar('string', { format: 'date-time' }),
    },
  },
  StockAdjustmentInput: {
    type: 'object',
    required: ['warehouseId', 'reason', 'items'],
    properties: {
      warehouseId: scalar('string', { format: 'uuid' }),
      reason: scalar('string', { maxLength: 500 }),
      note: nullableString(2000),
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['productId', 'countedQuantity'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            countedQuantity: scalar('string', { example: '12' }),
            unitCost: scalar('string', { example: '2.50' }),
          },
        },
      },
    },
  },
  StockAdjustmentUpdate: {
    type: 'object',
    properties: {
      reason: scalar('string', { maxLength: 500 }),
      note: nullableString(2000),
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
    },
  },
  StockAdjustment: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      adjustmentNumber: scalar('string'),
      warehouseId: scalar('string', { format: 'uuid' }),
      reason: scalar('string'),
      note: nullableString(2000),
      status: scalar('string', { enum: ['DRAFT', 'APPROVED', 'CANCELLED'] }),
      createdBy: scalar('string', { format: 'uuid' }),
      approvedBy: scalar('string', { format: 'uuid', nullable: true }),
      approvedAt: scalar('string', { format: 'date-time', nullable: true }),
      warehouse: { $ref: '#/components/schemas/Warehouse' },
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      ...timestamps,
    },
  },
  PurchaseOrderInput: {
    type: 'object',
    required: ['storeId', 'supplierId', 'warehouseId', 'items'],
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      supplierId: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      orderDate: scalar('string', { format: 'date-time' }),
      expectedDate: scalar('string', { format: 'date-time', nullable: true }),
      note: nullableString(2000),
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['productId', 'quantity', 'unitCost'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            quantity: scalar('string', { example: '10' }),
            unitCost: scalar('string', { example: '2.50' }),
            discountAmount: scalar('string', { example: '0.50' }),
            taxAmount: scalar('string', { example: '0.25' }),
          },
        },
      },
    },
  },
  PurchaseOrderUpdate: {
    type: 'object',
    properties: {
      supplierId: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      orderDate: scalar('string', { format: 'date-time' }),
      expectedDate: scalar('string', { format: 'date-time', nullable: true }),
      note: nullableString(2000),
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
    },
  },
  PurchaseOrder: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      orderNumber: scalar('string'),
      storeId: scalar('string', { format: 'uuid' }),
      supplierId: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      orderDate: scalar('string', { format: 'date-time' }),
      expectedDate: scalar('string', { format: 'date-time', nullable: true }),
      status: scalar('string', {
        enum: ['DRAFT', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
      }),
      subtotal: scalar('string'),
      discountAmount: scalar('string'),
      taxAmount: scalar('string'),
      totalAmount: scalar('string'),
      note: nullableString(2000),
      createdBy: scalar('string', { format: 'uuid' }),
      approvedBy: scalar('string', { format: 'uuid', nullable: true }),
      store: { $ref: '#/components/schemas/StoreRef' },
      supplier: { $ref: '#/components/schemas/Supplier' },
      warehouse: { $ref: '#/components/schemas/Warehouse' },
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      ...timestamps,
    },
  },
  GoodsReceiptInput: {
    type: 'object',
    required: ['purchaseOrderId', 'items'],
    properties: {
      purchaseOrderId: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      receiptDate: scalar('string', { format: 'date-time' }),
      note: nullableString(2000),
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['productId', 'receivedQuantity'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            receivedQuantity: scalar('string', { example: '6' }),
            unitCost: scalar('string', { example: '2.50' }),
          },
        },
      },
    },
  },
  GoodsReceipt: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      receiptNumber: scalar('string'),
      purchaseOrderId: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      supplierId: scalar('string', { format: 'uuid' }),
      receiptDate: scalar('string', { format: 'date-time' }),
      status: scalar('string', { enum: ['DRAFT', 'COMPLETED', 'CANCELLED'] }),
      note: nullableString(2000),
      receivedBy: scalar('string', { format: 'uuid' }),
      purchaseOrder: { $ref: '#/components/schemas/PurchaseOrder' },
      warehouse: { $ref: '#/components/schemas/Warehouse' },
      supplier: { $ref: '#/components/schemas/Supplier' },
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      createdAt: scalar('string', { format: 'date-time' }),
    },
  },
  StockTransferInput: {
    type: 'object',
    required: ['fromWarehouseId', 'toWarehouseId', 'items'],
    properties: {
      fromWarehouseId: scalar('string', { format: 'uuid' }),
      toWarehouseId: scalar('string', { format: 'uuid' }),
      transferDate: scalar('string', { format: 'date-time' }),
      note: nullableString(2000),
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['productId', 'quantity'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            quantity: scalar('string', { example: '7' }),
          },
        },
      },
    },
  },
  StockTransfer: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      transferNumber: scalar('string'),
      fromWarehouseId: scalar('string', { format: 'uuid' }),
      toWarehouseId: scalar('string', { format: 'uuid' }),
      status: scalar('string', {
        enum: ['DRAFT', 'APPROVED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'],
      }),
      transferDate: scalar('string', { format: 'date-time' }),
      note: nullableString(2000),
      createdBy: scalar('string', { format: 'uuid' }),
      approvedBy: scalar('string', { format: 'uuid', nullable: true }),
      fromWarehouse: { $ref: '#/components/schemas/Warehouse' },
      toWarehouse: { $ref: '#/components/schemas/Warehouse' },
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      ...timestamps,
    },
  },
  StockCountInput: {
    type: 'object',
    required: ['warehouseId'],
    properties: {
      warehouseId: scalar('string', { format: 'uuid' }),
      countDate: scalar('string', { format: 'date-time' }),
      note: nullableString(2000),
      status: scalar('string', { enum: ['DRAFT', 'IN_PROGRESS'] }),
      items: {
        type: 'array',
        items: {
          type: 'object',
          required: ['productId'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            countedQuantity: scalar('string', { nullable: true }),
          },
        },
      },
    },
  },
  StockCountUpdate: {
    type: 'object',
    properties: {
      countDate: scalar('string', { format: 'date-time' }),
      note: nullableString(2000),
      status: scalar('string', { enum: ['DRAFT', 'IN_PROGRESS'] }),
      items: {
        type: 'array',
        items: {
          type: 'object',
          required: ['productId', 'countedQuantity'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            countedQuantity: scalar('string', { nullable: true }),
          },
        },
      },
    },
  },
  StockCount: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      countNumber: scalar('string'),
      warehouseId: scalar('string', { format: 'uuid' }),
      status: scalar('string', {
        enum: ['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
      }),
      countDate: scalar('string', { format: 'date-time' }),
      note: nullableString(2000),
      createdBy: scalar('string', { format: 'uuid' }),
      approvedBy: scalar('string', { format: 'uuid', nullable: true }),
      warehouse: { $ref: '#/components/schemas/Warehouse' },
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      ...timestamps,
    },
  },
  RegisterInput: {
    type: 'object',
    required: ['storeId', 'name', 'code'],
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(2000),
      isActive: scalar('boolean'),
    },
  },
  Register: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      storeId: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      description: nullableString(2000),
      isActive: scalar('boolean'),
      store: { $ref: '#/components/schemas/StoreRef' },
      ...timestamps,
    },
  },
  ShiftOpenInput: {
    type: 'object',
    required: ['registerId', 'openingCash'],
    properties: {
      registerId: scalar('string', { format: 'uuid' }),
      openingCash: scalar('string', { example: '100.00' }),
      note: nullableString(2000),
    },
  },
  ShiftCloseInput: {
    type: 'object',
    required: ['actualCash'],
    properties: {
      actualCash: scalar('string', { example: '110.00' }),
      note: nullableString(2000),
    },
  },
  Shift: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      shiftNumber: scalar('string'),
      storeId: scalar('string', { format: 'uuid' }),
      registerId: scalar('string', { format: 'uuid' }),
      cashierId: scalar('string', { format: 'uuid' }),
      openedAt: scalar('string', { format: 'date-time' }),
      closedAt: scalar('string', { format: 'date-time', nullable: true }),
      openingCash: scalar('string'),
      expectedCash: scalar('string'),
      actualCash: scalar('string', { nullable: true }),
      cashDifference: scalar('string', { nullable: true }),
      status: scalar('string', { enum: ['OPEN', 'CLOSED'] }),
      note: nullableString(2000),
      closedBy: scalar('string', { format: 'uuid', nullable: true }),
      register: { $ref: '#/components/schemas/Register' },
      ...timestamps,
    },
  },
  SaleInput: {
    type: 'object',
    required: ['storeId', 'registerId', 'items', 'payments'],
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      registerId: scalar('string', { format: 'uuid' }),
      warehouseId: scalar('string', { format: 'uuid' }),
      customerId: scalar('string', { format: 'uuid', nullable: true }),
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['productId', 'quantity'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            quantity: scalar('string', { example: '2' }),
            discountCode: scalar('string', { maxLength: 50 }),
            discountAmount: scalar('string', { example: '1.00' }),
          },
        },
      },
      payments: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['method', 'amount'],
          properties: {
            method: scalar('string', {
              enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
            }),
            amount: scalar('string', { example: '20.00' }),
            referenceNumber: scalar('string', { maxLength: 100 }),
            confirmed: scalar('boolean'),
          },
        },
      },
      discountCode: scalar('string', { maxLength: 50 }),
      discountAmount: scalar('string', { example: '2.50' }),
      note: nullableString(2000),
      idempotencyKey: scalar('string', { maxLength: 100 }),
      heldSaleId: scalar('string', { format: 'uuid' }),
    },
  },
  SaleItem: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      saleId: scalar('string', { format: 'uuid' }),
      productId: scalar('string', { format: 'uuid' }),
      productName: scalar('string'),
      sku: scalar('string'),
      barcode: nullableString(100),
      quantity: scalar('string', { example: '2.0000' }),
      unitPrice: scalar('string', { example: '10.00' }),
      costPrice: scalar('string', { example: '4.00' }),
      discountAmount: scalar('string', { example: '2.00' }),
      taxRate: scalar('string', { example: '10.0000' }),
      taxAmount: scalar('string', { example: '1.80' }),
      lineSubtotal: scalar('string', { example: '20.00' }),
      lineTotal: scalar('string', { example: '19.80' }),
      trackInventory: scalar('boolean'),
      refundedQuantity: scalar('string', { example: '0.0000' }),
      refundedAmount: scalar('string', { example: '0.00' }),
    },
  },
  Sale: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      saleNumber: scalar('string'),
      storeId: scalar('string', { format: 'uuid' }),
      registerId: scalar('string', { format: 'uuid' }),
      shiftId: scalar('string', { format: 'uuid' }),
      cashierId: scalar('string', { format: 'uuid' }),
      customerId: scalar('string', { format: 'uuid', nullable: true }),
      warehouseId: scalar('string', { format: 'uuid' }),
      subtotal: scalar('string'),
      discountAmount: scalar('string'),
      taxAmount: scalar('string'),
      totalAmount: scalar('string'),
      paidAmount: scalar('string'),
      changeAmount: scalar('string'),
      status: scalar('string', {
        enum: ['DRAFT', 'COMPLETED', 'VOIDED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
      }),
      discountCode: nullableString(50),
      discountName: nullableString(150),
      note: nullableString(2000),
      soldAt: scalar('string', { format: 'date-time', nullable: true }),
      voidedAt: scalar('string', { format: 'date-time', nullable: true }),
      voidReason: nullableString(500),
      items: { type: 'array', items: { $ref: '#/components/schemas/SaleItem' } },
      payments: { type: 'array', items: { $ref: '#/components/schemas/Payment' } },
      ...timestamps,
    },
  },
  Payment: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      paymentNumber: scalar('string'),
      saleId: scalar('string', { format: 'uuid' }),
      method: scalar('string', {
        enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
      }),
      amount: scalar('string'),
      referenceNumber: nullableString(100),
      status: scalar('string', {
        enum: ['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'],
      }),
      refundedAmount: scalar('string'),
      paidAt: scalar('string', { format: 'date-time', nullable: true }),
      createdAt: scalar('string', { format: 'date-time' }),
    },
  },
  DiscountInput: {
    type: 'object',
    required: ['name', 'code', 'type', 'value'],
    properties: {
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      type: scalar('string', { enum: ['PERCENTAGE', 'FIXED'] }),
      value: scalar('string', { example: '10' }),
      startDate: scalar('string', { format: 'date-time', nullable: true }),
      endDate: scalar('string', { format: 'date-time', nullable: true }),
      minPurchaseAmount: scalar('string', { example: '0.00' }),
      maxDiscountAmount: scalar('string', { nullable: true }),
      isActive: scalar('boolean'),
    },
  },
  Discount: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      type: scalar('string', { enum: ['PERCENTAGE', 'FIXED'] }),
      value: scalar('string'),
      startDate: scalar('string', { format: 'date-time', nullable: true }),
      endDate: scalar('string', { format: 'date-time', nullable: true }),
      minPurchaseAmount: scalar('string'),
      maxDiscountAmount: scalar('string', { nullable: true }),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  RefundInput: {
    type: 'object',
    required: ['saleId', 'reason', 'paymentMethod', 'items'],
    properties: {
      saleId: scalar('string', { format: 'uuid' }),
      reason: scalar('string', { maxLength: 500 }),
      paymentMethod: scalar('string', {
        enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
      }),
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['saleItemId', 'quantity'],
          properties: {
            saleItemId: scalar('string', { format: 'uuid' }),
            quantity: scalar('string', { example: '1' }),
            restock: scalar('boolean'),
          },
        },
      },
    },
  },
  Refund: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      refundNumber: scalar('string'),
      saleId: scalar('string', { format: 'uuid' }),
      storeId: scalar('string', { format: 'uuid' }),
      shiftId: scalar('string', { format: 'uuid' }),
      cashierId: scalar('string', { format: 'uuid' }),
      reason: scalar('string'),
      refundAmount: scalar('string'),
      paymentMethod: scalar('string', {
        enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
      }),
      status: scalar('string', { enum: ['DRAFT', 'COMPLETED', 'CANCELLED'] }),
      refundedAt: scalar('string', { format: 'date-time', nullable: true }),
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      createdAt: scalar('string', { format: 'date-time' }),
    },
  },
  Receipt: {
    type: 'object',
    properties: {
      receiptNumber: scalar('string'),
      saleNumber: scalar('string'),
      status: scalar('string'),
      dateTime: scalar('string', { format: 'date-time' }),
      store: { type: 'object', additionalProperties: true },
      cashier: { $ref: '#/components/schemas/UserRef' },
      register: { $ref: '#/components/schemas/Register' },
      customer: { $ref: '#/components/schemas/Customer' },
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      subtotal: scalar('string'),
      discountAmount: scalar('string'),
      taxAmount: scalar('string'),
      totalAmount: scalar('string'),
      paidAmount: scalar('string'),
      changeAmount: scalar('string'),
      payments: { type: 'array', items: { $ref: '#/components/schemas/Payment' } },
      footer: scalar('string'),
      reprint: scalar('boolean'),
    },
  },
  CashTransactionInput: {
    type: 'object',
    required: ['type', 'amount', 'reason'],
    properties: {
      shiftId: scalar('string', { format: 'uuid' }),
      type: scalar('string', { enum: ['CASH_IN', 'CASH_OUT'] }),
      amount: scalar('string', { example: '20.00' }),
      reason: scalar('string', { maxLength: 500 }),
      note: nullableString(2000),
    },
  },
  CashTransaction: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      transactionNumber: scalar('string'),
      shiftId: scalar('string', { format: 'uuid' }),
      type: scalar('string', { enum: ['CASH_IN', 'CASH_OUT'] }),
      amount: scalar('string'),
      reason: scalar('string'),
      note: nullableString(2000),
      createdBy: scalar('string', { format: 'uuid' }),
      createdAt: scalar('string', { format: 'date-time' }),
    },
  },
  HeldSaleInput: {
    type: 'object',
    required: ['storeId', 'registerId', 'items'],
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      registerId: scalar('string', { format: 'uuid' }),
      customerId: scalar('string', { format: 'uuid', nullable: true }),
      note: nullableString(2000),
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['productId', 'quantity'],
          properties: {
            productId: scalar('string', { format: 'uuid' }),
            quantity: scalar('string', { example: '1' }),
            discountCode: scalar('string', { maxLength: 50 }),
            discountAmount: scalar('string'),
          },
        },
      },
    },
  },
  HeldSaleUpdate: {
    type: 'object',
    properties: {
      customerId: scalar('string', { format: 'uuid', nullable: true }),
      note: nullableString(2000),
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
    },
  },
  HeldSale: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      storeId: scalar('string', { format: 'uuid' }),
      registerId: scalar('string', { format: 'uuid' }),
      shiftId: scalar('string', { format: 'uuid', nullable: true }),
      cashierId: scalar('string', { format: 'uuid' }),
      customerId: scalar('string', { format: 'uuid', nullable: true }),
      items: { type: 'array', items: { type: 'object', additionalProperties: true } },
      note: nullableString(2000),
      status: scalar('string', { enum: ['ON_HOLD', 'RESUMED', 'CANCELLED'] }),
      ...timestamps,
    },
  },
  SalesReport: {
    type: 'object',
    properties: {
      grossSales: scalar('string'),
      transactionCount: scalar('integer'),
      discounts: scalar('string'),
      taxes: scalar('string'),
      refunds: scalar('string'),
      refundCount: scalar('integer'),
      netSales: scalar('string'),
    },
  },
  ProductSalesRow: {
    type: 'object',
    properties: {
      productId: scalar('string', { format: 'uuid' }),
      productName: scalar('string'),
      sku: scalar('string'),
      categoryId: scalar('string', { format: 'uuid', nullable: true }),
      categoryName: scalar('string', { nullable: true }),
      quantitySold: scalar('string'),
      quantityRefunded: scalar('string'),
      netQuantity: scalar('string'),
      grossRevenue: scalar('string'),
      refundAmount: scalar('string'),
      netRevenue: scalar('string'),
      revenueExcludingTax: scalar('string'),
      cogs: scalar('string'),
      grossProfit: scalar('string'),
    },
  },
  CategorySalesReport: {
    type: 'object',
    properties: {
      categoryId: scalar('string', { format: 'uuid' }),
      categoryName: scalar('string'),
      categoryCode: scalar('string'),
      quantitySold: scalar('string'),
      quantityRefunded: scalar('string'),
      grossRevenue: scalar('string'),
      refundAmount: scalar('string'),
      netRevenue: scalar('string'),
      revenueExcludingTax: scalar('string'),
      cogs: scalar('string'),
      grossProfit: scalar('string'),
    },
  },
  ProfitReport: {
    type: 'object',
    properties: {
      grossRevenue: scalar('string'),
      refunds: scalar('string'),
      taxes: scalar('string'),
      revenueExcludingTax: scalar('string'),
      cogs: scalar('string'),
      grossProfit: scalar('string'),
    },
  },
  InventoryReportRow: {
    type: 'object',
    properties: {
      stockId: scalar('string', { format: 'uuid' }),
      warehouse: { type: 'object', additionalProperties: true },
      product: { type: 'object', additionalProperties: true },
      quantity: scalar('string'),
      reservedQuantity: scalar('string'),
      availableQuantity: scalar('string'),
      unitCost: scalar('string'),
      stockValue: scalar('string'),
      lowStock: scalar('boolean'),
    },
  },
  StockMovementReport: {
    type: 'object',
    properties: {
      byType: { type: 'array', items: { type: 'object', additionalProperties: true } },
      totals: { type: 'object', additionalProperties: true },
    },
  },
  PaymentReport: {
    type: 'object',
    properties: {
      method: scalar('string'),
      payments: scalar('string'),
      paymentCount: scalar('integer'),
      refunds: scalar('string'),
      refundCount: scalar('integer'),
      net: scalar('string'),
    },
  },
  CashierReport: {
    type: 'object',
    properties: {
      cashierId: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      username: scalar('string'),
      transactions: scalar('integer'),
      grossSales: scalar('string'),
      discounts: scalar('string'),
      taxes: scalar('string'),
      cashReceived: scalar('string'),
      cashChange: scalar('string'),
      cashRefunds: scalar('string'),
      netCash: scalar('string'),
      refunds: scalar('string'),
      refundCount: scalar('integer'),
      shiftCount: scalar('integer'),
      expectedCash: scalar('string'),
      actualCash: scalar('string'),
      cashDifference: scalar('string'),
    },
  },
  RefundReport: {
    type: 'object',
    properties: {
      refunds: scalar('string'),
      refundCount: scalar('integer'),
      byReason: { type: 'array', items: { type: 'object', additionalProperties: true } },
      byProduct: { type: 'array', items: { type: 'object', additionalProperties: true } },
    },
  },
  DailySalesReport: {
    type: 'object',
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      storeName: scalar('string'),
      date: scalar('string', { example: '2026-01-15' }),
      transactions: scalar('integer'),
      grossSales: scalar('string'),
      discounts: scalar('string'),
      taxes: scalar('string'),
      refunds: scalar('string'),
      refundCount: scalar('integer'),
      netSales: scalar('string'),
    },
  },
  FinancialSummary: {
    type: 'object',
    properties: {
      grossSales: scalar('string'),
      discounts: scalar('string'),
      taxes: scalar('string'),
      refunds: scalar('string'),
      netSales: scalar('string'),
      revenueExcludingTax: scalar('string'),
      cogs: scalar('string'),
      grossProfit: scalar('string'),
      expenses: scalar('string'),
      netProfit: scalar('string'),
    },
  },
  DailyFinancialSummaryReport: {
    type: 'object',
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      storeName: scalar('string'),
      date: scalar('string', { example: '2026-01-15' }),
      transactions: scalar('integer'),
      totalSales: scalar('string'),
      cashSales: scalar('string'),
      cardSales: scalar('string'),
      qrBankSales: scalar('string'),
      otherSales: scalar('string'),
      discounts: scalar('string'),
      taxes: scalar('string'),
      refunds: scalar('string'),
      netSales: scalar('string'),
      expenses: scalar('string'),
      cashIn: scalar('string'),
      cashOut: scalar('string'),
      openingCash: scalar('string'),
      expectedCashBalance: scalar('string'),
      cogs: scalar('string'),
      grossProfit: scalar('string'),
      netProfit: scalar('string'),
    },
  },
  ExpenseCategoryInput: {
    type: 'object',
    required: ['name', 'code'],
    properties: {
      name: scalar('string', { maxLength: 150 }),
      code: scalar('string', { maxLength: 50 }),
      description: nullableString(2000),
      isActive: scalar('boolean'),
    },
  },
  ExpenseCategory: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      name: scalar('string'),
      code: scalar('string'),
      description: nullableString(2000),
      isActive: scalar('boolean'),
      ...timestamps,
    },
  },
  ExpenseInput: {
    type: 'object',
    required: ['storeId', 'categoryId', 'paymentMethod', 'expenseDate', 'description', 'amount'],
    properties: {
      storeId: scalar('string', { format: 'uuid' }),
      categoryId: scalar('string', { format: 'uuid' }),
      paymentMethod: scalar('string', {
        enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
      }),
      expenseDate: scalar('string', { example: '2026-01-15' }),
      description: scalar('string', { maxLength: 1000 }),
      referenceNumber: nullableString(100),
      amount: scalar('string', { example: '125.00' }),
    },
  },
  Expense: {
    type: 'object',
    properties: {
      id: scalar('string', { format: 'uuid' }),
      expenseNumber: scalar('string'),
      storeId: scalar('string', { format: 'uuid' }),
      categoryId: scalar('string', { format: 'uuid' }),
      paymentMethod: scalar('string', {
        enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
      }),
      expenseDate: scalar('string', { format: 'date-time' }),
      description: scalar('string'),
      referenceNumber: nullableString(100),
      amount: scalar('string'),
      createdBy: scalar('string', { format: 'uuid' }),
      category: { $ref: '#/components/schemas/ExpenseCategory' },
      store: { $ref: '#/components/schemas/StoreRef' },
      ...timestamps,
    },
  },
};

const inventoryPathParameters = {
  productId: {
    name: 'productId',
    in: 'path',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  },
  warehouseId: {
    name: 'warehouseId',
    in: 'path',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  },
};

const inventoryListParameters = [
  ...listParameters,
  { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
  { name: 'productId', in: 'query', schema: { type: 'string', format: 'uuid' } },
  { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
  { name: 'lowStock', in: 'query', schema: { type: 'boolean' } },
  { name: 'threshold', in: 'query', schema: { type: 'integer', minimum: 0, maximum: 1000000 } },
];

const bodyOf = (schema: string) => ({
  required: true,
  content: { 'application/json': { schema: { $ref: `#/components/schemas/${schema}` } } },
});

function inventoryActionPath(
  base: string,
  action: string,
  tag: string,
  summary: string,
  schema: string,
) {
  return {
    [`${base}/{id}/${action}`]: {
      post: {
        tags: [tag],
        summary,
        security: bearerSecurity,
        parameters: [idParameter],
        responses: { 200: dataResponse(schema), ...errorResponses },
      },
    },
  };
}

const inventoryPaths = {
  ...resourcePaths({
    resource: 'warehouses',
    tag: 'Warehouses',
    name: 'warehouses',
    schema: 'Warehouse',
    input: 'WarehouseInput',
    activate: true,
    extraListParameters: [
      { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
      { name: 'isDefault', in: 'query', schema: { type: 'boolean' } },
    ],
  }),
  '/api/v1/inventory': {
    get: {
      tags: ['Inventory'],
      summary: 'List stock balances',
      security: bearerSecurity,
      parameters: inventoryListParameters,
      responses: { 200: listResponse('Stock'), ...errorResponses },
    },
  },
  '/api/v1/inventory/low-stock': {
    get: {
      tags: ['Inventory'],
      summary: 'List stock balances at or below the low-stock threshold',
      security: bearerSecurity,
      parameters: inventoryListParameters,
      responses: { 200: listResponse('Stock'), ...errorResponses },
    },
  },
  '/api/v1/inventory/warehouse/{warehouseId}': {
    get: {
      tags: ['Inventory'],
      summary: 'List stock balances for a warehouse',
      security: bearerSecurity,
      parameters: [inventoryPathParameters.warehouseId, ...inventoryListParameters],
      responses: { 200: listResponse('Stock'), ...errorResponses },
    },
  },
  '/api/v1/inventory/{productId}': {
    get: {
      tags: ['Inventory'],
      summary: 'Get stock balances for a product across accessible warehouses',
      security: bearerSecurity,
      parameters: [inventoryPathParameters.productId],
      responses: { 200: dataResponse('StockProductView'), ...errorResponses },
    },
  },
  '/api/v1/stock-movements': {
    get: {
      tags: ['Stock Movements'],
      summary: 'List stock movements',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'productId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'type',
          in: 'query',
          schema: {
            type: 'string',
            enum: [
              'PURCHASE',
              'SALE',
              'SALE_RETURN',
              'PURCHASE_RETURN',
              'TRANSFER_IN',
              'TRANSFER_OUT',
              'ADJUSTMENT_IN',
              'ADJUSTMENT_OUT',
              'OPENING_STOCK',
              'STOCK_COUNT',
            ],
          },
        },
        { name: 'referenceType', in: 'query', schema: { type: 'string' } },
        { name: 'referenceId', in: 'query', schema: { type: 'string' } },
        { name: 'createdFrom', in: 'query', schema: { type: 'string', format: 'date-time' } },
        { name: 'createdTo', in: 'query', schema: { type: 'string', format: 'date-time' } },
      ],
      responses: { 200: listResponse('StockMovement'), ...errorResponses },
    },
  },
  '/api/v1/stock-movements/{id}': {
    get: {
      tags: ['Stock Movements'],
      summary: 'Get a stock movement',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('StockMovement'), ...errorResponses },
    },
  },
  '/api/v1/stock-adjustments': {
    get: {
      tags: ['Stock Adjustments'],
      summary: 'List stock adjustments',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: { type: 'string', enum: ['DRAFT', 'APPROVED', 'CANCELLED'] },
        },
      ],
      responses: { 200: listResponse('StockAdjustment'), ...errorResponses },
    },
    post: {
      tags: ['Stock Adjustments'],
      summary: 'Create a stock adjustment draft',
      security: bearerSecurity,
      requestBody: bodyOf('StockAdjustmentInput'),
      responses: { 201: dataResponse('StockAdjustment'), ...errorResponses },
    },
  },
  '/api/v1/stock-adjustments/{id}': {
    get: {
      tags: ['Stock Adjustments'],
      summary: 'Get a stock adjustment',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('StockAdjustment'), ...errorResponses },
    },
    patch: {
      tags: ['Stock Adjustments'],
      summary: 'Update a draft stock adjustment',
      security: bearerSecurity,
      parameters: [idParameter],
      requestBody: bodyOf('StockAdjustmentUpdate'),
      responses: { 200: dataResponse('StockAdjustment'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/stock-adjustments',
    'approve',
    'Stock Adjustments',
    'Approve a stock adjustment and apply the differences',
    'StockAdjustment',
  ),
  ...inventoryActionPath(
    '/api/v1/stock-adjustments',
    'cancel',
    'Stock Adjustments',
    'Cancel a draft stock adjustment',
    'StockAdjustment',
  ),
  '/api/v1/purchase-orders': {
    get: {
      tags: ['Purchase Orders'],
      summary: 'List purchase orders',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'supplierId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['DRAFT', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
          },
        },
      ],
      responses: { 200: listResponse('PurchaseOrder'), ...errorResponses },
    },
    post: {
      tags: ['Purchase Orders'],
      summary: 'Create a purchase order draft',
      security: bearerSecurity,
      requestBody: bodyOf('PurchaseOrderInput'),
      responses: { 201: dataResponse('PurchaseOrder'), ...errorResponses },
    },
  },
  '/api/v1/purchase-orders/{id}': {
    get: {
      tags: ['Purchase Orders'],
      summary: 'Get a purchase order',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('PurchaseOrder'), ...errorResponses },
    },
    patch: {
      tags: ['Purchase Orders'],
      summary: 'Update a draft purchase order',
      security: bearerSecurity,
      parameters: [idParameter],
      requestBody: bodyOf('PurchaseOrderUpdate'),
      responses: { 200: dataResponse('PurchaseOrder'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/purchase-orders',
    'approve',
    'Purchase Orders',
    'Approve a purchase order',
    'PurchaseOrder',
  ),
  ...inventoryActionPath(
    '/api/v1/purchase-orders',
    'cancel',
    'Purchase Orders',
    'Cancel a purchase order',
    'PurchaseOrder',
  ),
  '/api/v1/goods-receipts': {
    get: {
      tags: ['Goods Receipts'],
      summary: 'List goods receipts',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'purchaseOrderId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'supplierId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: { type: 'string', enum: ['DRAFT', 'COMPLETED', 'CANCELLED'] },
        },
      ],
      responses: { 200: listResponse('GoodsReceipt'), ...errorResponses },
    },
    post: {
      tags: ['Goods Receipts'],
      summary: 'Create a goods receipt draft',
      security: bearerSecurity,
      requestBody: bodyOf('GoodsReceiptInput'),
      responses: { 201: dataResponse('GoodsReceipt'), ...errorResponses },
    },
  },
  '/api/v1/goods-receipts/{id}': {
    get: {
      tags: ['Goods Receipts'],
      summary: 'Get a goods receipt',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('GoodsReceipt'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/goods-receipts',
    'complete',
    'Goods Receipts',
    'Complete a goods receipt and increase stock',
    'GoodsReceipt',
  ),
  '/api/v1/stock-transfers': {
    get: {
      tags: ['Stock Transfers'],
      summary: 'List stock transfers',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'fromWarehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'toWarehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['DRAFT', 'APPROVED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'],
          },
        },
      ],
      responses: { 200: listResponse('StockTransfer'), ...errorResponses },
    },
    post: {
      tags: ['Stock Transfers'],
      summary: 'Create a stock transfer draft',
      security: bearerSecurity,
      requestBody: bodyOf('StockTransferInput'),
      responses: { 201: dataResponse('StockTransfer'), ...errorResponses },
    },
  },
  '/api/v1/stock-transfers/{id}': {
    get: {
      tags: ['Stock Transfers'],
      summary: 'Get a stock transfer',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('StockTransfer'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/stock-transfers',
    'approve',
    'Stock Transfers',
    'Approve a stock transfer',
    'StockTransfer',
  ),
  ...inventoryActionPath(
    '/api/v1/stock-transfers',
    'complete',
    'Stock Transfers',
    'Complete a stock transfer and move stock atomically',
    'StockTransfer',
  ),
  ...inventoryActionPath(
    '/api/v1/stock-transfers',
    'cancel',
    'Stock Transfers',
    'Cancel a stock transfer',
    'StockTransfer',
  ),
  '/api/v1/stock-counts': {
    get: {
      tags: ['Stock Counts'],
      summary: 'List stock counts',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
          },
        },
      ],
      responses: { 200: listResponse('StockCount'), ...errorResponses },
    },
    post: {
      tags: ['Stock Counts'],
      summary: 'Start a stock count and snapshot system quantities',
      security: bearerSecurity,
      requestBody: bodyOf('StockCountInput'),
      responses: { 201: dataResponse('StockCount'), ...errorResponses },
    },
  },
  '/api/v1/stock-counts/{id}': {
    get: {
      tags: ['Stock Counts'],
      summary: 'Get a stock count',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('StockCount'), ...errorResponses },
    },
    patch: {
      tags: ['Stock Counts'],
      summary: 'Record counted quantities on an open stock count',
      security: bearerSecurity,
      parameters: [idParameter],
      requestBody: bodyOf('StockCountUpdate'),
      responses: { 200: dataResponse('StockCount'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/stock-counts',
    'approve',
    'Stock Counts',
    'Approve a stock count and apply the differences',
    'StockCount',
  ),
  ...inventoryActionPath(
    '/api/v1/stock-counts',
    'cancel',
    'Stock Counts',
    'Cancel an open stock count',
    'StockCount',
  ),
};

const posPaths = {
  ...resourcePaths({
    resource: 'registers',
    tag: 'Registers',
    name: 'registers',
    schema: 'Register',
    input: 'RegisterInput',
    activate: true,
    extraListParameters: [
      { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
    ],
  }),
  '/api/v1/shifts/open': {
    post: {
      tags: ['Shifts'],
      summary: 'Open a cashier shift',
      security: bearerSecurity,
      requestBody: bodyOf('ShiftOpenInput'),
      responses: { 201: dataResponse('Shift'), ...errorResponses },
    },
  },
  '/api/v1/shifts': {
    get: {
      tags: ['Shifts'],
      summary: 'List cashier shifts',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'registerId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'cashierId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'status', in: 'query', schema: { type: 'string', enum: ['OPEN', 'CLOSED'] } },
      ],
      responses: { 200: listResponse('Shift'), ...errorResponses },
    },
  },
  '/api/v1/shifts/current': {
    get: {
      tags: ['Shifts'],
      summary: 'Get the current open shift for the authenticated cashier',
      security: bearerSecurity,
      responses: { 200: dataResponse('Shift'), ...errorResponses },
    },
  },
  '/api/v1/shifts/{id}': {
    get: {
      tags: ['Shifts'],
      summary: 'Get a cashier shift',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('Shift'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/shifts',
    'close',
    'Shifts',
    'Close a cashier shift and reconcile cash',
    'Shift',
  ),
  '/api/v1/sales': {
    get: {
      tags: ['Sales'],
      summary: 'List sales',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'registerId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'shiftId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'cashierId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'customerId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['DRAFT', 'COMPLETED', 'VOIDED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
          },
        },
      ],
      responses: { 200: listResponse('Sale'), ...errorResponses },
    },
    post: {
      tags: ['Sales'],
      summary: 'Complete a POS sale and take payment',
      security: bearerSecurity,
      requestBody: bodyOf('SaleInput'),
      responses: { 201: dataResponse('Sale'), ...errorResponses },
    },
  },
  '/api/v1/sales/{id}': {
    get: {
      tags: ['Sales'],
      summary: 'Get a sale',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('Sale'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/sales',
    'void',
    'Sales',
    'Void a completed sale and restore stock',
    'Sale',
  ),
  '/api/v1/payments': {
    get: {
      tags: ['Payments'],
      summary: 'List payments',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'saleId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'method',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
          },
        },
        {
          name: 'status',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'],
          },
        },
      ],
      responses: { 200: listResponse('Payment'), ...errorResponses },
    },
  },
  '/api/v1/payments/{id}': {
    get: {
      tags: ['Payments'],
      summary: 'Get a payment',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('Payment'), ...errorResponses },
    },
  },
  '/api/v1/discounts': {
    get: {
      tags: ['Discounts'],
      summary: 'List discounts',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        {
          name: 'type',
          in: 'query',
          schema: { type: 'string', enum: ['PERCENTAGE', 'FIXED'] },
        },
        { name: 'isActive', in: 'query', schema: { type: 'boolean' } },
      ],
      responses: { 200: listResponse('Discount'), ...errorResponses },
    },
    post: {
      tags: ['Discounts'],
      summary: 'Create a discount',
      security: bearerSecurity,
      requestBody: bodyOf('DiscountInput'),
      responses: { 201: dataResponse('Discount'), ...errorResponses },
    },
  },
  '/api/v1/discounts/{id}': {
    get: {
      tags: ['Discounts'],
      summary: 'Get a discount',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('Discount'), ...errorResponses },
    },
    patch: {
      tags: ['Discounts'],
      summary: 'Update a discount',
      security: bearerSecurity,
      parameters: [idParameter],
      requestBody: bodyOf('DiscountInput'),
      responses: { 200: dataResponse('Discount'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/discounts',
    'activate',
    'Discounts',
    'Activate a discount',
    'Discount',
  ),
  ...inventoryActionPath(
    '/api/v1/discounts',
    'deactivate',
    'Discounts',
    'Deactivate a discount',
    'Discount',
  ),
  '/api/v1/refunds': {
    get: {
      tags: ['Refunds'],
      summary: 'List refunds',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'saleId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'shiftId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: { type: 'string', enum: ['DRAFT', 'COMPLETED', 'CANCELLED'] },
        },
      ],
      responses: { 200: listResponse('Refund'), ...errorResponses },
    },
    post: {
      tags: ['Refunds'],
      summary: 'Create a refund draft',
      security: bearerSecurity,
      requestBody: bodyOf('RefundInput'),
      responses: { 201: dataResponse('Refund'), ...errorResponses },
    },
  },
  '/api/v1/refunds/{id}': {
    get: {
      tags: ['Refunds'],
      summary: 'Get a refund',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('Refund'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/refunds',
    'complete',
    'Refunds',
    'Complete a refund, restore stock and update payments',
    'Refund',
  ),
  ...inventoryActionPath('/api/v1/refunds', 'cancel', 'Refunds', 'Cancel a refund draft', 'Refund'),
  '/api/v1/receipts/{saleId}': {
    get: {
      tags: ['Receipts'],
      summary: 'Get a receipt for a sale',
      security: bearerSecurity,
      parameters: [
        {
          name: 'saleId',
          in: 'path',
          required: true,
          schema: { type: 'string', format: 'uuid' },
        },
        { name: 'reprint', in: 'query', schema: { type: 'boolean' } },
      ],
      responses: { 200: dataResponse('Receipt'), ...errorResponses },
    },
  },
  '/api/v1/cash-transactions': {
    get: {
      tags: ['Cash Transactions'],
      summary: 'List cash in and cash out transactions',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'shiftId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'type', in: 'query', schema: { type: 'string', enum: ['CASH_IN', 'CASH_OUT'] } },
        { name: 'createdBy', in: 'query', schema: { type: 'string', format: 'uuid' } },
      ],
      responses: { 200: listResponse('CashTransaction'), ...errorResponses },
    },
    post: {
      tags: ['Cash Transactions'],
      summary: 'Record a cash in or cash out',
      security: bearerSecurity,
      requestBody: bodyOf('CashTransactionInput'),
      responses: { 201: dataResponse('CashTransaction'), ...errorResponses },
    },
  },
  '/api/v1/cash-transactions/{id}': {
    get: {
      tags: ['Cash Transactions'],
      summary: 'Get a cash transaction',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('CashTransaction'), ...errorResponses },
    },
  },
  '/api/v1/held-sales': {
    get: {
      tags: ['Held Sales'],
      summary: 'List held sales',
      security: bearerSecurity,
      parameters: [
        ...listParameters,
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'registerId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'shiftId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'cashierId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'customerId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'status',
          in: 'query',
          schema: { type: 'string', enum: ['ON_HOLD', 'RESUMED', 'CANCELLED'] },
        },
      ],
      responses: { 200: listResponse('HeldSale'), ...errorResponses },
    },
    post: {
      tags: ['Held Sales'],
      summary: 'Hold an unfinished sale',
      security: bearerSecurity,
      requestBody: bodyOf('HeldSaleInput'),
      responses: { 201: dataResponse('HeldSale'), ...errorResponses },
    },
  },
  '/api/v1/held-sales/{id}': {
    get: {
      tags: ['Held Sales'],
      summary: 'Get a held sale',
      security: bearerSecurity,
      parameters: [idParameter],
      responses: { 200: dataResponse('HeldSale'), ...errorResponses },
    },
    patch: {
      tags: ['Held Sales'],
      summary: 'Update a held sale',
      security: bearerSecurity,
      parameters: [idParameter],
      requestBody: bodyOf('HeldSaleUpdate'),
      responses: { 200: dataResponse('HeldSale'), ...errorResponses },
    },
  },
  ...inventoryActionPath(
    '/api/v1/held-sales',
    'resume',
    'Held Sales',
    'Resume a held sale',
    'HeldSale',
  ),
  ...inventoryActionPath(
    '/api/v1/held-sales',
    'cancel',
    'Held Sales',
    'Cancel a held sale',
    'HeldSale',
  ),
};

const reportCommonParameters = [
  { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
  { name: 'cashierId', in: 'query', schema: { type: 'string', format: 'uuid' } },
  { name: 'registerId', in: 'query', schema: { type: 'string', format: 'uuid' } },
  { name: 'from', in: 'query', schema: { type: 'string', example: '2026-01-01' } },
  { name: 'to', in: 'query', schema: { type: 'string', example: '2026-01-31' } },
];

const reportPaths = {
  '/api/v1/reports/sales': {
    get: {
      tags: ['Reports'],
      summary: 'Sales report',
      security: bearerSecurity,
      parameters: reportCommonParameters,
      responses: { 200: dataResponse('SalesReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/products': {
    get: {
      tags: ['Reports'],
      summary: 'Product sales report',
      security: bearerSecurity,
      parameters: [
        ...reportCommonParameters,
        { name: 'productId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'categoryId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        ...listParameters,
      ],
      responses: { 200: listResponse('ProductSalesRow'), ...errorResponses },
    },
  },
  '/api/v1/reports/categories': {
    get: {
      tags: ['Reports'],
      summary: 'Category sales report',
      security: bearerSecurity,
      parameters: [
        ...reportCommonParameters,
        { name: 'categoryId', in: 'query', schema: { type: 'string', format: 'uuid' } },
      ],
      responses: { 200: dataResponse('CategorySalesReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/profit': {
    get: {
      tags: ['Reports'],
      summary: 'Profit report using historical sale item costs',
      security: bearerSecurity,
      parameters: [
        ...reportCommonParameters,
        { name: 'productId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'categoryId', in: 'query', schema: { type: 'string', format: 'uuid' } },
      ],
      responses: { 200: dataResponse('ProfitReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/inventory': {
    get: {
      tags: ['Reports'],
      summary: 'Inventory valuation and low-stock report',
      security: bearerSecurity,
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'productId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'categoryId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'lowStock', in: 'query', schema: { type: 'boolean' } },
        { name: 'threshold', in: 'query', schema: { type: 'integer', minimum: 0 } },
        ...listParameters,
      ],
      responses: { 200: listResponse('InventoryReportRow'), ...errorResponses },
    },
  },
  '/api/v1/reports/stock-movements': {
    get: {
      tags: ['Reports'],
      summary: 'Stock movement report grouped by movement type',
      security: bearerSecurity,
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'warehouseId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'productId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        {
          name: 'type',
          in: 'query',
          schema: {
            type: 'string',
            enum: [
              'PURCHASE',
              'SALE',
              'SALE_RETURN',
              'PURCHASE_RETURN',
              'TRANSFER_IN',
              'TRANSFER_OUT',
              'ADJUSTMENT_IN',
              'ADJUSTMENT_OUT',
              'OPENING_STOCK',
              'STOCK_COUNT',
            ],
          },
        },
        { name: 'from', in: 'query', schema: { type: 'string', example: '2026-01-01' } },
        { name: 'to', in: 'query', schema: { type: 'string', example: '2026-01-31' } },
      ],
      responses: { 200: dataResponse('StockMovementReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/payments': {
    get: {
      tags: ['Reports'],
      summary: 'Payments grouped by payment method',
      security: bearerSecurity,
      parameters: [
        ...reportCommonParameters,
        {
          name: 'method',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
          },
        },
      ],
      responses: { 200: dataResponse('PaymentReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/cashiers': {
    get: {
      tags: ['Reports'],
      summary: 'Cashier performance report',
      security: bearerSecurity,
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'cashierId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'from', in: 'query', schema: { type: 'string', example: '2026-01-01' } },
        { name: 'to', in: 'query', schema: { type: 'string', example: '2026-01-31' } },
      ],
      responses: { 200: dataResponse('CashierReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/refunds': {
    get: {
      tags: ['Reports'],
      summary: 'Refund report by reason and product',
      security: bearerSecurity,
      parameters: [
        ...reportCommonParameters,
        {
          name: 'paymentMethod',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
          },
        },
      ],
      responses: { 200: dataResponse('RefundReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/daily-sales': {
    get: {
      tags: ['Reports'],
      summary: 'Daily sales report by store',
      security: bearerSecurity,
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'from', in: 'query', schema: { type: 'string', example: '2026-01-01' } },
        { name: 'to', in: 'query', schema: { type: 'string', example: '2026-01-31' } },
      ],
      responses: { 200: dataResponse('DailySalesReport'), ...errorResponses },
    },
  },
  '/api/v1/reports/financial-summary': {
    get: {
      tags: ['Reports'],
      summary: 'Financial summary for a period',
      security: bearerSecurity,
      parameters: reportCommonParameters,
      responses: { 200: dataResponse('FinancialSummary'), ...errorResponses },
    },
  },
  '/api/v1/reports/daily-summary': {
    get: {
      tags: ['Reports'],
      summary: 'Daily financial summary by store',
      security: bearerSecurity,
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'from', in: 'query', schema: { type: 'string', example: '2026-01-01' } },
        { name: 'to', in: 'query', schema: { type: 'string', example: '2026-01-31' } },
      ],
      responses: { 200: dataResponse('DailyFinancialSummaryReport'), ...errorResponses },
    },
  },
  ...resourcePaths({
    resource: 'expense-categories',
    tag: 'Expense Categories',
    name: 'expense categories',
    schema: 'ExpenseCategory',
    input: 'ExpenseCategoryInput',
  }),
  ...resourcePaths({
    resource: 'expenses',
    tag: 'Expenses',
    name: 'expenses',
    schema: 'Expense',
    input: 'ExpenseInput',
    extraListParameters: [
      { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
      { name: 'categoryId', in: 'query', schema: { type: 'string', format: 'uuid' } },
      {
        name: 'paymentMethod',
        in: 'query',
        schema: {
          type: 'string',
          enum: ['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER'],
        },
      },
      { name: 'from', in: 'query', schema: { type: 'string', example: '2026-01-01' } },
      { name: 'to', in: 'query', schema: { type: 'string', example: '2026-01-31' } },
    ],
  }),
};

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Coffee POS API',
    version: '0.5.0',
    description:
      'Backend API for the coffee shop point-of-sale system. Phase 1 core management, Phase 2 inventory, Phase 3 POS operations, and Phase 4 reports and financial management including expenses and timezone-aware financial summaries.',
  },
  servers: [{ url: '/', description: 'Current host' }],
  tags: [
    { name: 'Health', description: 'Service liveness and readiness' },
    { name: 'Auth', description: 'Authentication and session management' },
    { name: 'Stores', description: 'Store management and store access' },
    { name: 'Users', description: 'User administration' },
    { name: 'Roles', description: 'Roles and role permissions' },
    { name: 'Permissions', description: 'Permission catalog' },
    { name: 'Customers', description: 'Customer records' },
    { name: 'Suppliers', description: 'Supplier records' },
    { name: 'Categories', description: 'Hierarchical product categories' },
    { name: 'Brands', description: 'Product brands' },
    { name: 'Units', description: 'Product units' },
    { name: 'Products', description: 'Product catalog' },
    { name: 'Taxes', description: 'Tax configuration' },
    { name: 'Settings', description: 'Global and store settings' },
    { name: 'Audit', description: 'Administrative audit log' },
    { name: 'Warehouses', description: 'Store warehouses' },
    { name: 'Inventory', description: 'Stock balances and low-stock queries' },
    { name: 'Stock Movements', description: 'Permanent stock movement history' },
    { name: 'Stock Adjustments', description: 'Manual stock adjustments' },
    { name: 'Purchase Orders', description: 'Supplier purchase orders' },
    { name: 'Goods Receipts', description: 'Receiving stock against purchase orders' },
    { name: 'Stock Transfers', description: 'Warehouse-to-warehouse stock transfers' },
    { name: 'Stock Counts', description: 'Physical stock counts' },
    { name: 'Registers', description: 'POS terminals and cash registers' },
    { name: 'Shifts', description: 'Cashier shifts and cash reconciliation' },
    { name: 'Sales', description: 'POS sales and checkout' },
    { name: 'Payments', description: 'Sale payments' },
    { name: 'Discounts', description: 'Sale and item discounts' },
    { name: 'Refunds', description: 'Sale refunds and returns' },
    { name: 'Receipts', description: 'Sale receipt retrieval and reprinting' },
    { name: 'Cash Transactions', description: 'Cash in and cash out movements' },
    { name: 'Held Sales', description: 'Temporarily held carts' },
    { name: 'Reports', description: 'Sales, inventory, profit and financial reports' },
    { name: 'Expenses', description: 'Store expense records' },
    { name: 'Expense Categories', description: 'Expense category catalog' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Liveness check',
        operationId: 'getHealth',
        responses: {
          200: {
            description: 'Service is running',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
        },
      },
    },
    '/ready': {
      get: {
        tags: ['Health'],
        summary: 'Readiness check',
        description: 'Verifies that the API can reach PostgreSQL.',
        operationId: 'getReadiness',
        responses: {
          200: {
            description: 'Service and database are ready',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
          503: {
            description: 'Database is unavailable',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in with email and password',
        operationId: 'login',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } },
          },
        },
        responses: {
          200: {
            description: 'Authenticated',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } },
            },
          },
          ...errorResponses,
        },
      },
    },
    '/api/v1/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate a refresh token and issue a new token pair',
        operationId: 'refreshTokens',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RefreshTokenRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'New token pair issued',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } },
            },
          },
          ...errorResponses,
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke a refresh token',
        operationId: 'logout',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RefreshTokenRequest' },
            },
          },
        },
        responses: { 204: { description: 'Refresh token revoked' }, ...errorResponses },
      },
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get the authenticated user',
        operationId: 'getCurrentUser',
        security: bearerSecurity,
        responses: { 200: dataResponse('User'), ...errorResponses },
      },
    },
    '/api/v1/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: 'Change the current user password',
        operationId: 'changePassword',
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ChangePasswordRequest' } },
          },
        },
        responses: { 204: { description: 'Password changed' }, ...errorResponses },
      },
    },
    ...resourcePaths({
      resource: 'stores',
      tag: 'Stores',
      name: 'stores',
      schema: 'Store',
      input: 'StoreInput',
      activate: true,
    }),
    ...resourcePaths({
      resource: 'users',
      tag: 'Users',
      name: 'users',
      schema: 'User',
      input: 'UserInput',
      activate: true,
      extraListParameters: [
        { name: 'roleId', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
      ],
    }),
    ...resourcePaths({
      resource: 'roles',
      tag: 'Roles',
      name: 'roles',
      schema: 'Role',
      input: 'RoleInput',
    }),
    ...resourcePaths({
      resource: 'permissions',
      tag: 'Permissions',
      name: 'permissions',
      schema: 'Permission',
      input: 'PermissionInput',
    }),
    ...resourcePaths({
      resource: 'customers',
      tag: 'Customers',
      name: 'customers',
      schema: 'Customer',
      input: 'CustomerInput',
      activate: true,
    }),
    ...resourcePaths({
      resource: 'suppliers',
      tag: 'Suppliers',
      name: 'suppliers',
      schema: 'Supplier',
      input: 'SupplierInput',
      activate: true,
    }),
    ...resourcePaths({
      resource: 'categories',
      tag: 'Categories',
      name: 'categories',
      schema: 'Category',
      input: 'CategoryInput',
      activate: true,
    }),
    ...resourcePaths({
      resource: 'brands',
      tag: 'Brands',
      name: 'brands',
      schema: 'Brand',
      input: 'BrandInput',
      activate: true,
    }),
    ...resourcePaths({
      resource: 'units',
      tag: 'Units',
      name: 'units',
      schema: 'Unit',
      input: 'UnitInput',
      activate: true,
    }),
    ...resourcePaths({
      resource: 'products',
      tag: 'Products',
      name: 'products',
      schema: 'Product',
      input: 'ProductInput',
      activate: true,
    }),
    ...resourcePaths({
      resource: 'taxes',
      tag: 'Taxes',
      name: 'taxes',
      schema: 'Tax',
      input: 'TaxInput',
      activate: true,
    }),
    '/api/v1/users/{id}/password': {
      patch: {
        tags: ['Users'],
        summary: 'Reset a user password',
        security: bearerSecurity,
        parameters: [idParameter],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['newPassword'],
                properties: { newPassword: scalar('string', { minLength: 12, maxLength: 128 }) },
              },
            },
          },
        },
        responses: { 204: { description: 'Password reset' }, ...errorResponses },
      },
    },
    '/api/v1/roles/{id}/permissions': {
      put: {
        tags: ['Roles'],
        summary: 'Replace the permissions assigned to a role',
        security: bearerSecurity,
        parameters: [idParameter],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['permissionIds'],
                properties: {
                  permissionIds: {
                    type: 'array',
                    items: scalar('string', { format: 'uuid' }),
                  },
                },
              },
            },
          },
        },
        responses: { 200: dataResponse('Role'), ...errorResponses },
      },
    },
    '/api/v1/settings': {
      get: {
        tags: ['Settings'],
        summary: 'Get global settings',
        security: bearerSecurity,
        responses: { 200: dataResponse('SettingsView'), ...errorResponses },
      },
      put: {
        tags: ['Settings'],
        summary: 'Update global settings',
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/SettingsUpdate' } },
          },
        },
        responses: { 200: dataResponse('SettingsView'), ...errorResponses },
      },
    },
    '/api/v1/settings/stores/{storeId}': {
      get: {
        tags: ['Settings'],
        summary: 'Get global and store-specific settings',
        security: bearerSecurity,
        parameters: [
          {
            name: 'storeId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: { 200: dataResponse('SettingsView'), ...errorResponses },
      },
      put: {
        tags: ['Settings'],
        summary: 'Update store-specific settings',
        security: bearerSecurity,
        parameters: [
          {
            name: 'storeId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/SettingsUpdate' } },
          },
        },
        responses: { 200: dataResponse('SettingsView'), ...errorResponses },
      },
    },
    '/api/v1/audit-logs': {
      get: {
        tags: ['Audit'],
        summary: 'List audit log entries',
        security: bearerSecurity,
        parameters: [
          ...listParameters,
          { name: 'module', in: 'query', schema: { type: 'string' } },
          { name: 'action', in: 'query', schema: { type: 'string' } },
          { name: 'userId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'storeId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'createdFrom', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'createdTo', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ],
        responses: { 200: listResponse('AuditLog'), ...errorResponses },
      },
    },
    ...inventoryPaths,
    ...posPaths,
    ...reportPaths,
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: scalar('string', { format: 'email', maxLength: 254 }),
          password: scalar('string', { minLength: 8, maxLength: 128 }),
        },
      },
      ChangePasswordRequest: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: scalar('string', { maxLength: 128 }),
          newPassword: scalar('string', { minLength: 12, maxLength: 128 }),
        },
      },
      RefreshTokenRequest: {
        type: 'object',
        required: ['refreshToken'],
        properties: { refreshToken: scalar('string', { maxLength: 4096 }) },
      },
      AuthData: {
        type: 'object',
        required: ['accessToken', 'refreshToken', 'user'],
        properties: {
          accessToken: scalar('string'),
          refreshToken: scalar('string'),
          user: { $ref: '#/components/schemas/User' },
        },
      },
      AuthResponse: {
        type: 'object',
        required: ['data'],
        properties: { data: { $ref: '#/components/schemas/AuthData' } },
      },
      PaginationMeta: {
        type: 'object',
        required: ['page', 'limit', 'total', 'totalPages'],
        properties: {
          page: scalar('integer'),
          limit: scalar('integer'),
          total: scalar('integer'),
          totalPages: scalar('integer'),
        },
      },
      HealthResponse: {
        type: 'object',
        required: ['status', 'timestamp'],
        properties: {
          status: scalar('string', { example: 'ok' }),
          database: scalar('string', { example: 'up' }),
          uptime: scalar('number', { example: 12.34 }),
          timestamp: scalar('string', { format: 'date-time' }),
        },
      },
      Error: {
        type: 'object',
        required: ['code', 'message', 'requestId'],
        properties: {
          code: scalar('string', { example: 'VALIDATION_ERROR' }),
          message: scalar('string'),
          requestId: scalar('string'),
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: scalar('string'),
                message: scalar('string'),
              },
            },
          },
        },
      },
      ErrorResponse: {
        type: 'object',
        required: ['error'],
        properties: { error: { $ref: '#/components/schemas/Error' } },
      },
      ...resourceSchemas,
    },
    responses: {
      BadRequest: {
        description: 'Invalid request',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      Unauthorized: {
        description: 'Authentication failed',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      Forbidden: {
        description: 'Insufficient permissions',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      NotFound: {
        description: 'Resource not found',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      Conflict: {
        description: 'Business rule conflict',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      TooManyRequests: {
        description: 'Rate limit exceeded',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      InternalError: {
        description: 'Unexpected server error',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
    },
  },
};
