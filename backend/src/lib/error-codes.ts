// Catálogo de erros da API: o backend responde `code` estável (+ `params`) e `message` em inglês (fallback e log).
// O painel traduz pelo `code`; chave nova aqui exige a mesma chave em frontend/src/locales/*/errors.json.
export const ERROR_MESSAGES = {
    // http e genéricos
    'http.rate_limited': 'Too many requests, try again in {seconds} seconds',
    'server.internal': 'Internal server error',
    'server.write_no_row': 'The write did not return the expected row',
    'server.queue_not_configured': 'Message queue is not configured (RABBITMQ_URL)',
    'validation.failed': 'Validation error',
    // auth
    'auth.unauthenticated': 'Not authenticated',
    'auth.forbidden': 'Permission denied',
    'auth.invalid_credentials': 'Invalid email or password',
    'auth.invalid_session': 'Invalid or expired session',
    'auth.account_blocked': 'User or tenant is blocked',
    'auth.internal_note_forbidden': 'Permission denied to set the internal note',
    // bootstrap
    'bootstrap.unavailable': 'Resource unavailable',
    'bootstrap.token_not_set': 'Set BOOTSTRAP_TOKEN on the server for the first access',
    'bootstrap.token_invalid': 'Invalid first access token',
    'bootstrap.conflict': 'A user with this email or a plan with this name already exists',
    // tenants
    'tenant.not_found': 'Tenant not found',
    'tenant.conflict': 'A tenant with this SIP domain or IXC contract already exists',
    'tenant.sip_domain_locked': 'The SIP domain cannot change once accounts exist (their passwords depend on it)',
    'tenant.has_dids': 'Tenant still has DIDs: return the numbers before deleting',
    // users
    'user.not_found': 'User not found',
    'user.email_conflict': 'A user with this email already exists',
    'user.self_update_forbidden': 'You cannot change your own account through this route',
    'user.super_admin_no_tenant': 'A super_admin does not belong to a tenant',
    'user.tenant_required': 'Provide the user tenant',
    'user.assignments_user_only': 'Only the user role has assigned DIDs and SIP accounts',
    'user.super_admin_role_fixed': 'The super_admin role cannot change',
    'user.owner_protected': 'Only the system owner can change the owner account',
    // trunks
    'trunk.not_found': 'Trunk not found',
    'trunk.name_conflict': 'A trunk with this name already exists',
    'trunk.register_needs_credentials': 'A REGISTER trunk requires username and realm',
    'trunk.register_needs_password': 'Provide the REGISTER password',
    'trunk.in_group': 'Trunk is in a trunk group: remove it from the group or deactivate it instead of deleting',
    // trunk groups
    'trunk_group.not_found': 'Trunk group not found',
    'trunk_group.name_conflict': 'A trunk group with this name already exists',
    'trunk_group.in_use': 'Group is used by a route: change the route before deleting',
    // route plans
    'route_plan.not_found': 'Route plan not found',
    'route_plan.name_conflict': 'A route plan with this name already exists',
    'route_plan.in_use': 'Plan is used by a tenant or SIP account',
    'route.not_found': 'Route not found',
    'route.conflict': 'A route with this prefix and priority already exists in the plan',
    // rates
    'trunk_rate.not_found': 'Rate not found',
    'trunk_rate.prefix_conflict': 'This trunk already has a rate for this prefix',
    'trunk_rate.no_valid_rows': 'No valid row in the file: nothing was changed',
    // blocked destinations
    'blocked_destination.conflict': 'Prefix already blocked',
    'blocked_destination.not_found': 'Blocked destination not found',
    // dids
    'did.not_found': 'DID not found',
    'did.conflict': 'DID already registered',
    'did.in_use': 'DID in use',
    'did.destination_account_not_found': 'Destination SIP account not found in this tenant',
    'did.in_tenant': 'DID already belongs to a tenant: return it to stock before assigning it to another',
    'did.stock_no_destination': 'A DID in stock has no destination: assign it to a tenant',
    // sip accounts
    'sip_account.not_found': 'SIP account not found',
    'sip_account.conflict': 'SIP username already exists in this tenant or IP already used by another account',
    'sip_account.forbidden_overrides':
        'Permission denied to set route plan, external CallerID, blocked prefixes or usage limits',
    'sip_account.channels_over_tenant': 'Channel sublimit is higher than the tenant limit',
    'sip_account.cps_over_tenant': 'CPS sublimit is higher than the tenant CPS',
    'sip_account.calls_per_minute_over_tenant': 'Calls per minute sublimit is higher than the tenant limit',
    'sip_account.daily_minutes_over_tenant': 'Daily minutes sublimit is higher than the tenant cap',
    'sip_account.default_did_not_found': 'Default DID not found in this tenant',
    'sip_account.password_reset_required': 'Use the password reset to switch the account to digest',
    'sip_account.ip_required': 'IP authentication requires at least one address',
    'sip_account.is_did_destination': 'Account is a DID destination: change the destination before deleting',
    'sip_account.did_not_in_tenant': 'DID not found in this tenant',
    'sip_account.account_not_in_tenant': 'SIP account not found in this tenant',
    // ixc
    'ixc.not_configured': 'IXC integration is not configured (IXC_BASE_URL and IXC_TOKEN)',
    'ixc.sync_running': 'Sync already running, try again shortly',
    // kamailio
    'kamailio.unavailable': 'Kamailio unavailable',
    'kamailio.rpc_rejected': 'Kamailio rejected the RPC ({status})',
    'kamailio.rpc_error': 'Kamailio: {detail}',
    // system / backup
    'system.backup_password_required':
        'Provide the backup password (x-backup-password header, minimum {min} characters)',
    'system.bad_file': 'Invalid or corrupted backup file, or wrong password',
    'system.busy': 'An export or import is already running',
    'system.pg_tool_missing': '{name} not found on the server (install postgresql-client or set PG_BIN_DIR)',
    'system.dump_failed': 'Failed to start pg_dump',
    'system.import_needs_empty': 'Import is only possible on an empty system: companies already exist',
    'system.not_a_backup': 'The file is not a valid Hermes backup',
    'system.backup_unreadable': 'Could not read the backup. Check the server log.',
    'system.restore_failed': 'The restore failed and the database was kept as it was. Check the server log.',
    'system.plan_not_found': 'Route plan not found',
    'http.bad_request': 'Bad request',
    'http.not_found': 'Not found',
    // validação (mensagens customizadas dos schemas Zod)
    'validation.update_empty': 'Provide at least one field to update',
    'validation.trunk_duplicate': 'Duplicate trunk in the group',
    'validation.time_zone_invalid': 'Invalid time zone',
    'validation.e164_invalid': 'Invalid E.164 number (e.g. 5511912345678)',
    'validation.sip_user_invalid': 'Invalid SIP username (2 to 64: letters, digits, dot, hyphen, underscore)',
    'validation.sip_domain_invalid': 'Invalid SIP domain',
    'validation.range_order': '"from" must be before "to"',
    'validation.range_max_days': 'Maximum period of {days} days',
    'validation.prefix_length': 'Prefix must have 1 to {max} digits',
    'validation.money_negative': 'Value cannot be negative',
    'validation.money_too_high': 'Value is too high',
    'validation.money_decimals': 'Value accepts up to 6 decimal places',
    'validation.prefix_search_digits': 'Prefix search accepts digits only',
    'validation.area_code_invalid': 'Invalid area code',
    'validation.rate_cost_invalid': 'Invalid cost',
    'validation.rate_increment_invalid': 'Invalid increment',
    'validation.rate_min_invalid': 'Invalid minimum',
    'validation.rate_fee_invalid': 'Invalid fee',
    'validation.duplicate_prefix': 'Duplicate prefix in the file (the first row wins)',
    'validation.row_invalid': 'Invalid row',
    'validation.password_min': 'Password must be at least {minimum} characters',
    'validation.host_invalid': 'Invalid host (IP or hostname)',
    'validation.tech_prefix_digits': 'Technical prefix must contain digits only',
    'validation.register_credentials': 'A REGISTER trunk requires username, realm and password',
    'validation.prefix_digits': 'Prefix must contain digits only (E.164 without +)',
    'validation.prefix_duplicate': 'Repeated prefix in the list',
    'validation.did_destination':
        'Destination sip_account requires destinationSipAccountId; destination ip requires destinationAddress',
    'validation.did_stock': 'A DID in stock (no tenant) has no destination',
    'validation.did_assigned': 'A DID of a tenant requires a destination (destinationType)',
} as const

export type ErrorCode = keyof typeof ERROR_MESSAGES
export type ErrorParams = Record<string, string | number>

export const isErrorCode = (value: unknown): value is ErrorCode =>
    typeof value === 'string' && Object.hasOwn(ERROR_MESSAGES, value)

export const formatErrorMessage = (code: ErrorCode, params?: ErrorParams) =>
    ERROR_MESSAGES[code].replace(/\{(\w+)\}/g, (_, key: string) => String(params?.[key] ?? `{${key}}`))
