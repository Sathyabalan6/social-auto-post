/**
 * SocialPulse Studio - API Security & Integration Test Suite
 * Tests HTTP route guards, RBAC, Anti-IDOR, Host Header protection, and CRUD flows
 */

const assert = require('node:assert');
const http = require('node:http');
const { app } = require('../src/server');
const { generateToken, ROLES } = require('../src/auth');
const db = require('../src/db');

console.log('🧪 Starting SocialPulse Studio HTTP Security & API Integration Test Suite...\n');

// Configure test secrets
process.env.ENCRYPTION_SECRET = process.env.ENCRYPTION_SECRET || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_at_least_32_characters_long';

// Start ephemeral HTTP server on random free port
const server = http.createServer(app);

server.listen(0, '127.0.0.1', async () => {
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function api(path, options = {}) {
    const url = `${baseUrl}${path}`;
    const headers = { ...(options.headers || {}) };
    if (options.token) {
      headers['Authorization'] = `Bearer ${options.token}`;
    }
    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body
    });
    let data = null;
    const text = await res.text();
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data, text, headers: res.headers };
  }

  try {
    // ------------------------------------------------------------------------
    // 1. Health & Status Probes (Public)
    // ------------------------------------------------------------------------
    console.log('1. Testing Public Health & Observability Probes:');
    const healthz = await api('/healthz');
    assert.strictEqual(healthz.status, 200, '/healthz should return 200');
    assert.strictEqual(healthz.data.status, 'healthy');

    const readyz = await api('/readyz');
    assert.strictEqual(readyz.status, 200, '/readyz should return 200');
    assert.strictEqual(readyz.data.status, 'ready');

    const status = await api('/api/status');
    assert.strictEqual(status.status, 200, '/api/status should return 200');
    assert.strictEqual(status.data.status, 'ok');

    const metrics = await api('/metrics');
    assert.strictEqual(metrics.status, 200, '/metrics should return 200');
    assert(metrics.text.includes('process_uptime_seconds'), 'Must export process_uptime_seconds');
    assert(metrics.text.includes('socialpulse_posts_total'), 'Must export socialpulse_posts_total');
    console.log('   ✓ /healthz, /readyz, /api/status, and /metrics Prometheus probes verified');

    // ------------------------------------------------------------------------
    // 2. DNS Rebinding & Host Header Validation
    // ------------------------------------------------------------------------
    console.log('\n2. Testing Host Header & DNS Rebinding Security:');
    const spoofedStatusCode = await new Promise((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1',
        port,
        path: '/healthz',
        headers: { Host: 'localhost.attacker.com' }
      }, (res) => {
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end();
    });
    assert.strictEqual(spoofedStatusCode, 403, 'Spoofed host header must be blocked with 403');
    console.log('   ✓ Malicious Host header (localhost.attacker.com) correctly blocked (403)');

    // ------------------------------------------------------------------------
    // 3. Security Hardening: Unauthenticated Requests Blocked (401)
    // ------------------------------------------------------------------------
    console.log('\n3. Testing Unauthenticated Route Protection (Zero Auth):');

    const unauthPosts = await api('/api/posts');
    assert.strictEqual(unauthPosts.status, 401, 'GET /api/posts must require authentication');

    const unauthCreatePost = await api('/api/posts', { method: 'POST', body: { master_text: 'Test' } });
    assert.strictEqual(unauthCreatePost.status, 401, 'POST /api/posts must require authentication');

    const unauthClients = await api('/api/clients');
    assert.strictEqual(unauthClients.status, 401, 'GET /api/clients must require authentication');

    const unauthCreateClient = await api('/api/clients', { method: 'POST', body: { name: 'Evil' } });
    assert.strictEqual(unauthCreateClient.status, 401, 'POST /api/clients must require authentication');

    const unauthTranscode = await api('/api/media/transcode/vertical', { method: 'POST' });
    assert.strictEqual(unauthTranscode.status, 401, 'POST /api/media/transcode/vertical must require authentication');

    const unauthInspect = await api('/api/media/inspect', { method: 'POST' });
    assert.strictEqual(unauthInspect.status, 401, 'POST /api/media/inspect must require authentication');

    const unauthPresign = await api('/api/media/presign-upload', { method: 'POST', body: { filename: 'test.mp4' } });
    assert.strictEqual(unauthPresign.status, 401, 'POST /api/media/presign-upload must require authentication');

    const unauthUpload = await api('/uploads/secret-file.mp4');
    assert.strictEqual(unauthUpload.status, 403, 'Unauthenticated access to /uploads must be blocked with 403');

    const unauthRegister = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'anonymous-owner-attack@example.com',
        password: 'AttackPass2026!',
        name: 'Anonymous Owner',
        role: 'OWNER',
        client_id: 1
      }
    });
    assert.strictEqual(unauthRegister.status, 401, 'Anonymous self-registration must be rejected (401)');

    const unauthOAuthStart = await api('/auth/youtube?clientId=1');
    assert.strictEqual(unauthOAuthStart.status, 401, 'Unauthenticated YouTube OAuth start must be rejected (401)');

    const unauthOAuthUrl = await api('/api/auth/youtube/url?clientId=1');
    assert.strictEqual(unauthOAuthUrl.status, 401, 'Unauthenticated YouTube OAuth URL lookup must be rejected (401)');
    console.log('   ✓ All sensitive mutating & data endpoints rejected unauthenticated requests (401/403)');

    // ------------------------------------------------------------------------
    // 4. Authentication Flow (Login & Token Issuance)
    // ------------------------------------------------------------------------
    console.log('\n4. Testing Authentication Flow (Login):');
    const invalidLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@socialpulse.local', password: 'WrongPassword!' }
    });
    assert.strictEqual(invalidLogin.status, 401, 'Invalid password must return 401');

    const validLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@socialpulse.local', password: process.env.ADMIN_PASSWORD || 'SocialPulseAdmin2026!' }
    });
    assert.strictEqual(validLogin.status, 200, 'Valid admin credentials must return 200');
    assert(validLogin.data.token, 'Response must include JWT token');
    const adminToken = validLogin.data.token;
    console.log('   ✓ User login and JWT token issuance verified');

    // ------------------------------------------------------------------------
    // 5. Authenticated CRUD & Management Operations
    // ------------------------------------------------------------------------
    console.log('\n5. Testing Authenticated CRUD Operations:');
    const clientsRes = await api('/api/clients', { token: adminToken });
    assert.strictEqual(clientsRes.status, 200, 'GET /api/clients with token must return 200');
    assert(Array.isArray(clientsRes.data.clients), 'Should return clients list');

    // Create post with admin token
    const newPostRes = await api('/api/posts', {
      method: 'POST',
      token: adminToken,
      body: {
        master_text: 'Integration test post with external link https://example.com/spec',
        platforms: ['youtube', 'x'],
        action: 'draft'
      }
    });
    assert.strictEqual(newPostRes.status, 200, 'POST /api/posts with token must succeed (200)');
    const createdPostId = newPostRes.data.postId;
    assert(createdPostId, 'Post ID must be returned');

    // Edit post with admin token
    const editPostRes = await api(`/api/posts/${createdPostId}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        master_text: 'Updated post content for integration test',
        platforms: ['youtube', 'x'],
        action: 'draft'
      }
    });
    assert.strictEqual(editPostRes.status, 200, 'PUT /api/posts/:id with token must succeed (200)');

    // Reschedule post
    const futureDate = new Date(Date.now() + 86400000).toISOString();
    const rescheduleRes = await api(`/api/posts/${createdPostId}/schedule`, {
      method: 'PATCH',
      token: adminToken,
      body: { scheduled_at: futureDate }
    });
    assert.strictEqual(rescheduleRes.status, 200, 'PATCH /api/posts/:id/schedule must succeed (200)');
    console.log('   ✓ Authenticated post creation, modification, and rescheduling verified');

    // ------------------------------------------------------------------------
    // 5b. RBAC Write Protection & Registration Hardening
    // ------------------------------------------------------------------------
    console.log('\n5b. Testing RBAC Write Protection & Registration Hardening:');
    const viewerToken = generateToken({
      id: 96,
      email: 'viewer.client1@test.local',
      role: ROLES.VIEWER,
      client_id: 1,
      name: 'Client 1 Viewer'
    });
    const client1AdminToken = generateToken({
      id: 95,
      email: 'admin.client1@test.local',
      role: ROLES.ADMIN,
      client_id: 1,
      name: 'Client 1 Admin'
    });
    const client2AdminToken = generateToken({
      id: 94,
      email: 'admin.client2@test.local',
      role: ROLES.ADMIN,
      client_id: 2,
      name: 'Client 2 Admin'
    });

    const viewerUpdate = await api(`/api/posts/${createdPostId}`, {
      method: 'PUT',
      token: viewerToken,
      body: { master_text: 'Viewer overwrite attempt', platforms: ['x'] }
    });
    assert.strictEqual(viewerUpdate.status, 403, 'VIEWER must not edit posts (403)');
    assert(db.getPostById(createdPostId).master_text.includes('Updated post content'), 'VIEWER edit must not alter stored post');

    const viewerCreate = await api('/api/posts', {
      method: 'POST',
      token: viewerToken,
      body: { master_text: 'Viewer post attempt', platforms: ['x'], action: 'draft' }
    });
    assert.strictEqual(viewerCreate.status, 403, 'VIEWER must not create posts (403)');

    const viewerReschedule = await api(`/api/posts/${createdPostId}/schedule`, {
      method: 'PATCH',
      token: viewerToken,
      body: { scheduled_at: futureDate }
    });
    assert.strictEqual(viewerReschedule.status, 403, 'VIEWER must not reschedule posts (403)');

    const viewerDelete = await api(`/api/posts/${createdPostId}`, {
      method: 'DELETE',
      token: viewerToken
    });
    assert.strictEqual(viewerDelete.status, 403, 'VIEWER must not delete posts (403)');

    const viewerRetry = await api(`/api/posts/${createdPostId}/retry`, {
      method: 'POST',
      token: viewerToken
    });
    assert.strictEqual(viewerRetry.status, 403, 'VIEWER must not retry posts (403)');

    const viewerSync = await api('/api/inbox/sync', {
      method: 'POST',
      token: viewerToken,
      body: { client_id: 1 }
    });
    assert.strictEqual(viewerSync.status, 403, 'VIEWER must not trigger inbox sync (403)');

    const viewerInboxReply = await api('/api/inbox/999999/reply', {
      method: 'POST',
      token: viewerToken,
      body: { reply_text: 'Viewer reply attempt' }
    });
    assert.strictEqual(viewerInboxReply.status, 403, 'VIEWER must not reply to inbox tasks (403)');

    const viewerInboxDelete = await api('/api/inbox/999999', {
      method: 'DELETE',
      token: viewerToken
    });
    assert.strictEqual(viewerInboxDelete.status, 403, 'VIEWER must not delete inbox tasks (403)');

    const viewerMediaInspect = await api('/api/media/inspect', {
      method: 'POST',
      token: viewerToken,
      body: { filename: 'sample.mp4' }
    });
    assert.strictEqual(viewerMediaInspect.status, 403, 'VIEWER must not invoke media inspection (403)');

    const viewerAccountCreate = await api('/api/clients/1/accounts', {
      method: 'POST',
      token: viewerToken,
      body: { platform: 'x', account_name: 'Viewer Account', tokens: { accessToken: 'viewer-token' } }
    });
    assert.strictEqual(viewerAccountCreate.status, 403, 'VIEWER must not register social accounts (403)');

    const viewerRegister = await api('/api/auth/register', {
      method: 'POST',
      token: viewerToken,
      body: {
        email: `viewer-register-${Date.now()}@test.local`,
        password: 'SecurePass123!',
        name: 'Viewer Register Attempt',
        role: 'EDITOR',
        client_id: 1
      }
    });
    assert.strictEqual(viewerRegister.status, 403, 'VIEWER must not register users (403)');

    const adminOwnerEscalation = await api('/api/auth/register', {
      method: 'POST',
      token: client1AdminToken,
      body: {
        email: `admin-escalate-${Date.now()}@test.local`,
        password: 'SecurePass123!',
        name: 'Escalated Owner',
        role: 'OWNER',
        client_id: 1
      }
    });
    assert.strictEqual(adminOwnerEscalation.status, 403, 'ADMIN must not create OWNER accounts (403)');

    const adminCrossTenantRegister = await api('/api/auth/register', {
      method: 'POST',
      token: client1AdminToken,
      body: {
        email: `admin-cross-${Date.now()}@test.local`,
        password: 'SecurePass123!',
        name: 'Cross Tenant User',
        role: 'VIEWER',
        client_id: 2
      }
    });
    assert.strictEqual(adminCrossTenantRegister.status, 403, 'ADMIN must not register users into another tenant (403)');

    const adminOwnTenantRegister = await api('/api/auth/register', {
      method: 'POST',
      token: client1AdminToken,
      body: {
        email: `admin-own-${Date.now()}@test.local`,
        password: 'SecurePass123!',
        name: 'Registered Viewer',
        role: 'VIEWER'
      }
    });
    assert.strictEqual(adminOwnTenantRegister.status, 200, 'ADMIN should register users in own tenant (200)');
    assert.strictEqual(adminOwnTenantRegister.data.user.client_id, 1, 'Default registration tenant must be caller client');
    assert.strictEqual(adminOwnTenantRegister.data.user.role, 'VIEWER', 'Requested role must be persisted');
    db.deleteUser(adminOwnTenantRegister.data.user.id);
    console.log('   ✓ VIEWER write attempts blocked, ADMIN escalation/cross-tenant registration blocked, own-tenant registration verified');

    // ------------------------------------------------------------------------
    // 6. Anti-IDOR & Tenant Isolation Verification
    // ------------------------------------------------------------------------
    console.log('\n6. Testing Anti-IDOR & Multi-Tenant Data Isolation:');
    // Create an EDITOR user belonging strictly to Client Workspace #2
    const client2User = { id: 99, email: 'editor@client2.local', role: ROLES.EDITOR, client_id: 2, name: 'Client 2 Editor' };
    const client2Token = generateToken(client2User);

    // Attempt 1: Client 2 Editor tries to modify Client 1's post (IDOR attack)
    const idorUpdate = await api(`/api/posts/${createdPostId}`, {
      method: 'PUT',
      token: client2Token,
      body: { master_text: 'Hacked by Client 2', platforms: ['x'] }
    });
    assert.strictEqual(idorUpdate.status, 403, 'Cross-tenant post update must be blocked (403 Forbidden)');

    // Attempt 2: Client 2 Editor tries to delete Client 1's post
    const idorDelete = await api(`/api/posts/${createdPostId}`, {
      method: 'DELETE',
      token: client2Token
    });
    assert.strictEqual(idorDelete.status, 403, 'Cross-tenant post deletion must be blocked (403 Forbidden)');

    // Attempt 3: Client 2 Editor tries to access Client 1 accounts
    const idorAccounts = await api('/api/clients/1/accounts', {
      token: client2Token
    });
    assert.strictEqual(idorAccounts.status, 403, 'Cross-tenant account access must be blocked (403 Forbidden)');

    // Attempt 4: Unauthenticated attacker tries to modify post without token (testing the previous IDOR bypass bug)
    const noTokenUpdate = await api(`/api/posts/${createdPostId}`, {
      method: 'PUT',
      body: { master_text: 'Anonymous overwrite attempt' }
    });
    assert.strictEqual(noTokenUpdate.status, 401, 'Unauthenticated post update must be rejected (401)');

    // Attempt 5: Cross-tenant failed-post retry IDOR
    const idorRetry = await api(`/api/posts/${createdPostId}/retry`, {
      method: 'POST',
      token: client2Token
    });
    assert.strictEqual(idorRetry.status, 403, 'Cross-tenant post retry must be blocked (403)');

    // Attempt 6: Cross-tenant audit/export IDOR (ADMIN of another tenant)
    const idorAudit = await api('/api/clients/1/audit', {
      token: client2AdminToken
    });
    assert.strictEqual(idorAudit.status, 403, 'Cross-tenant audit log access must be blocked (403)');

    const idorExport = await api('/api/clients/1/export', {
      token: client2AdminToken
    });
    assert.strictEqual(idorExport.status, 403, 'Cross-tenant DSAR export must be blocked (403)');

    // Attempt 7: Cross-tenant OAuth start must not mint Google state for another tenant
    const idorOAuthStart = await api('/auth/youtube?clientId=1', {
      token: client2AdminToken
    });
    assert.strictEqual(idorOAuthStart.status, 403, 'Cross-tenant OAuth redirect start must be blocked (403)');

    const idorOAuthUrl = await api('/api/auth/youtube/url?clientId=1', {
      token: client2AdminToken
    });
    assert.strictEqual(idorOAuthUrl.status, 403, 'Cross-tenant OAuth URL endpoint must be blocked (403)');

    // Attempt 8: Queue-rule delete IDOR and VIEWER mutation
    const createRuleRes = await api('/api/clients/1/queue-rules', {
      method: 'POST',
      token: adminToken,
      body: { timezone: 'UTC', iso_weekday: 5, local_time: '18:30' }
    });
    assert.strictEqual(createRuleRes.status, 200, 'Creating queue rule for own tenant should succeed');
    const createdRuleId = createRuleRes.data.rule.id;

    const idorRuleDelete = await api(`/api/queue-rules/${createdRuleId}`, {
      method: 'DELETE',
      token: client2Token
    });
    assert.strictEqual(idorRuleDelete.status, 403, 'Cross-tenant queue-rule deletion must be blocked (403)');

    const viewerRuleDelete = await api(`/api/queue-rules/${createdRuleId}`, {
      method: 'DELETE',
      token: viewerToken
    });
    assert.strictEqual(viewerRuleDelete.status, 403, 'VIEWER queue-rule deletion must be blocked (403)');

    const ownRuleDelete = await api(`/api/queue-rules/${createdRuleId}`, {
      method: 'DELETE',
      token: adminToken
    });
    assert.strictEqual(ownRuleDelete.status, 200, 'Authorized queue-rule deletion should succeed');

    // Account API: decrypted tokens must never be returned; cross-tenant mutations blocked
    const tempClientRes = await api('/api/clients', {
      method: 'POST',
      token: adminToken,
      body: { name: `Security Test Client ${Date.now()}`, color_code: '#123456' }
    });
    assert.strictEqual(tempClientRes.status, 200, 'Creating temporary security test client should succeed');
    const tempClientId = tempClientRes.data.client.id;

    const tempAccountRes = await api(`/api/clients/${tempClientId}/accounts`, {
      method: 'POST',
      token: adminToken,
      body: {
        platform: 'x',
        account_name: 'Secret Token Test Account',
        account_handle: '@secret',
        tokens: { accessToken: 'API_TOKEN_MUST_NOT_LEAK_12345' }
      }
    });
    assert.strictEqual(tempAccountRes.status, 200, 'Registering account credentials should succeed');
    const tempAccountId = tempAccountRes.data.id;

    const safeAccountList = await api(`/api/clients/${tempClientId}/accounts`, {
      token: adminToken
    });
    assert.strictEqual(safeAccountList.status, 200, 'Listing accounts should succeed');
    const accountListJson = JSON.stringify(safeAccountList.data);
    assert(!accountListJson.includes('API_TOKEN_MUST_NOT_LEAK_12345'), 'Decrypted account tokens must never be returned by API');
    assert(!accountListJson.includes('"tokens"'), 'Account token object must not be present in API response');
    assert.strictEqual(safeAccountList.data.accounts[0].has_tokens, true, 'Account metadata should expose has_tokens boolean');

    const idorAccountDelete = await api(`/api/accounts/${tempAccountId}`, {
      method: 'DELETE',
      token: client2AdminToken
    });
    assert.strictEqual(idorAccountDelete.status, 403, 'Cross-tenant account deletion must be blocked (403)');

    const cleanupTempClient = await api(`/api/clients/${tempClientId}`, {
      method: 'DELETE',
      token: adminToken
    });
    assert.strictEqual(cleanupTempClient.status, 200, 'Temporary test client cleanup should succeed');
    assert.strictEqual(db.getPostById(createdPostId).client_id, 1, 'Original post remains in Client 1');
    console.log('   ✓ Anti-IDOR tenant boundary enforced across users (403) and anonymous actors (401)');

    // ------------------------------------------------------------------------
    // 7. Single-Use Magic Link Review Workflow
    // ------------------------------------------------------------------------
    console.log('\n7. Testing Single-Use Magic Link Review Gate:');
    const approvalReq = await api(`/api/posts/${createdPostId}/request-approval`, {
      method: 'POST',
      token: adminToken
    });
    assert.strictEqual(approvalReq.status, 200, 'Requesting approval link must succeed (200)');
    assert(approvalReq.data.magicLink, 'Magic link URL must be returned');

    // Extract token from magicLink
    const magicUrl = new URL(approvalReq.data.magicLink);
    const magicToken = magicUrl.searchParams.get('token');

    // Review page without token -> 403 without rendering post content
    const reviewNoToken = await api(`/review/${createdPostId}`);
    assert.strictEqual(reviewNoToken.status, 403, 'Review without token must be rejected (403)');
    assert(!reviewNoToken.text.includes('Updated post content for integration test'), 'Invalid review response must not leak post content');
    assert(!reviewNoToken.text.includes('data-action='), 'Invalid review response must not render approval controls');

    // Review page with forged token -> 403 without rendering post content
    const reviewBadToken = await api(`/review/${createdPostId}?token=${'a'.repeat(64)}`);
    assert.strictEqual(reviewBadToken.status, 403, 'Review with forged token must be rejected (403)');
    assert(!reviewBadToken.text.includes('Updated post content for integration test'), 'Forged review token must not leak post content');

    // Review page with valid token -> should show Pending Review + escaped content
    const reviewValid = await api(`/review/${createdPostId}?token=${magicToken}`);
    assert.strictEqual(reviewValid.status, 200, 'Review with valid token must return 200');
    assert(reviewValid.text.includes('Pending Review'), 'Review with valid token must show Pending Review');
    assert(reviewValid.text.includes('Updated post content for integration test'), 'Valid pending review must render post content');
    assert(reviewValid.headers.get('cache-control')?.includes('no-store'), 'Review response must set Cache-Control: no-store');
    assert(reviewValid.headers.get('x-robots-tag')?.includes('noindex'), 'Review response must set X-Robots-Tag noindex');

    // Approve post via token
    const approveRes = await api(`/api/review/${createdPostId}/approve`, {
      method: 'POST',
      body: { token: magicToken }
    });
    assert.strictEqual(approveRes.status, 200, 'Post approval with valid token must return 200');

    // Review page after approval -> must show Approved shell without leaking content
    const reviewAfterApproval = await api(`/review/${createdPostId}?token=${magicToken}`);
    assert.strictEqual(reviewAfterApproval.status, 200, 'Approved review shell should return 200');
    assert(reviewAfterApproval.text.includes('Approved'), 'Review page must reflect Approved state');
    assert(!reviewAfterApproval.text.includes('Updated post content for integration test'), 'Consumed review link must not render post content');

    // Replay attack prevention: Attempt to approve again with same token -> must return 403
    const replayApprove = await api(`/api/review/${createdPostId}/approve`, {
      method: 'POST',
      body: { token: magicToken }
    });
    assert.strictEqual(replayApprove.status, 403, 'Replay attack on consumed magic link must be rejected (403)');
    console.log('   ✓ Single-use magic link atomic invalidation & replay prevention verified');

    // ------------------------------------------------------------------------
    // 8. Failed Post Retry & Diagnostics
    // ------------------------------------------------------------------------
    console.log('\n8. Testing Failed Post Retry & Diagnostics:');
    const retryRes = await api(`/api/posts/${createdPostId}/retry`, {
      method: 'POST',
      token: adminToken
    });
    assert.strictEqual(retryRes.status, 200, 'POST /api/posts/:id/retry must return 200');
    assert.strictEqual(retryRes.data.success, true);
    console.log('   ✓ Post retry & diagnostics endpoint verified');

    // Cleanup test post
    await api(`/api/posts/${createdPostId}`, { method: 'DELETE', token: adminToken });

    console.log('\n======================================================');
    console.log('🎉 ALL HTTP SECURITY & API INTEGRATION TESTS PASSED! (100%)');
    console.log('======================================================\n');
  } catch (err) {
    console.error('\n❌ Test Failure:', err);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
