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
};

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Coffee POS API',
    version: '0.2.0',
    description:
      'Backend API for the coffee shop point-of-sale system. Phase 1 covers core management: stores, users, roles, permissions, customers, suppliers, catalog data, taxes and settings.',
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
