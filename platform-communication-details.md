# @lkovari/microfrontend-platform-communication — integration reference

This document describes **@lkovari/microfrontend-platform-communication@^0.2.1** (library API and behavior) and how **`nx-mf-df/`** in this monorepo wires it with Native Federation. **§18** maps library concepts to real files and participant IDs in this repo.

---

## 1. Package facts

| Field | Value |
|--------|--------|
| npm name | `@lkovari/microfrontend-platform-communication` |
| Version in repo | `0.2.1` |
| `type` | `module` |
| `sideEffects` | `false` (tree-shake friendly) |
| Runtime dependency | `zod` `^3.23.8` (always install; used for validators) |
| Build target (library) | ES2022 (`tsup` `target: 'es2022'`) |

**Peer dependencies** (all marked optional in `peerDependenciesMeta`; install what you use):

- `@angular/core` `>=17.0.0` — Angular integration
- `rxjs` `>=7.0.0` — used by `BusService.messages$()` only
- `react` `>=18.0.0`, `vue` `>=3.3.0` — optional adapters

**Engines** (package metadata): Node `>=18.17.0`; package manager example in repo uses `pnpm@9`.

**Install**

```bash
npm install @lkovari/microfrontend-platform-communication@^0.2.1 zod
```

Angular projects already have `@angular/core`; add `rxjs` if not present.

### 1.1 pnpm patch in `nx-mf-df` (this monorepo)

Published **0.2.1** ships **`dist/**/*.js`** but `package.json` **`exports`** still reference **`.mjs`**. **Native Federation** shared-package bundling resolves those paths and fails without a fix.

This repo applies:

| Item | Path |
|------|------|
| Patch | `nx-mf-df/patches/@lkovari__microfrontend-platform-communication@0.2.1.patch` |
| Registration | `nx-mf-df/pnpm-workspace.yaml` → `patchedDependencies` |

The patch rewrites `import` / `module` fields from `.mjs` to `.js`. After `pnpm install`, the lockfile records `0.2.1(patch_hash=…)`.

Upgrade notes: [`CHANGELOG-2026-05-24.md`](CHANGELOG-2026-05-24.md).

---

## 2. Public entry points (`package.json` `exports`)

The published artifact exposes **six** conditional entry points (`import` / `require` / `types`):

| Subpath | Role |
|---------|------|
| `@lkovari/microfrontend-platform-communication` | Re-exports **contracts**, **schemas**, **core** only (root `src/index.ts`) |
| `@lkovari/microfrontend-platform-communication/contracts` | Type-only contracts (`MessageBase`, message kinds, `AckResult`, …) |
| `@lkovari/microfrontend-platform-communication/schemas` | Zod schemas for messages (`MessageBaseSchema`, `EventMessageSchema`, …) |
| `@lkovari/microfrontend-platform-communication/core` | Framework-agnostic bus, host bridge, registry, state sync, errors |
| `@lkovari/microfrontend-platform-communication/angular` | `provideBus`, `provideHostBridge`, `provideRemotePlatformBus`, `injectBus`, `injectHostBridge`, `BusService`, `HostBridgeService`, tokens |
| `@lkovari/microfrontend-platform-communication/react` | `BusProvider`, `HostBridgeProvider`, hooks |
| `@lkovari/microfrontend-platform-communication/vue` | `createBusPlugin`, `createHostBridgePlugin`, composables |

**Implication for tree-shaking:** Import from the smallest surface you need (for example `.../angular` in apps, `.../contracts` in shared contract libs).

### 2.1 TypeScript: `moduleResolution` and `Window`

- Use **`moduleResolution`: `"bundler"`** (typical Angular CLI) or **`"node16"` / `"nodenext"`** so `package.json` `exports` resolve correctly for subpaths like `.../angular` and `.../core`.
- The library declares **`window.__MFE_BRIDGE__`** via `declare global` in the host-bridge module. Importing symbols from **`@lkovari/microfrontend-platform-communication/core`** (or anything that re-exports that module) pulls in the merged **`Window`** shape for TypeScript. If you only read the handle without importing from the package, add your own ambient declaration matching `MfeBridgeHandle` or import `isValidMfeBridgeHandle` once for the side effect of types.

---

## 3. Architectural model (what the library actually does)

### 3.1 In-process event bus

`createBus` builds a **`Bus`** instance backed by a browser **`EventTarget`**. Messages are dispatched as `CustomEvent` instances with a fixed internal `type` string (`@lkovari/microfrontend-platform-communication/message`). Subscribers register listeners; delivery is queued (`sync` or `microtask`).

There is **no** `postMessage`, **no** WebSocket, and **no** cross-origin transport in this package. All participants that should communicate must share the **same `Bus` instance** (same JavaScript realm / same bundle runtime as the shell).

### 3.2 Host-mediated remotes

The tests encode the intended MFE rule explicitly: **two separate `createBus` instances do not deliver to each other**. Remotes that each instantiate their own bus are isolated. **Cross-remote traffic** happens when every party uses **`bridge.getBus()`** from the **same** `MfeBridgeHandle` (single shared bus), typically owned by the shell.

### 3.3 Window bridge handle

`createHostBridge` assigns **`window.__MFE_BRIDGE__`** to an **`MfeBridgeHandle`** (when `window` exists). That handle exposes:

- `protocolVersion` — constant `MFE_BRIDGE_PROTOCOL_VERSION` (`1`)
- `appId`, `remotes` — metadata (remotes list is not enforced as ACL in core; it documents intent — see **§7**)
- `getBus()` — the shared `Bus`
- `tryPublish(message)` — **never throws** for publish-time failures; returns `Ack` or `Nack`
- `getSnapshot?(stateKey)` — present when `stateSync` is enabled on the bridge; returns **`unknown`** (narrow with Zod in app code)
- `dispose()` — tears down optional state sync listener and clears `window.__MFE_BRIDGE__` if it still points at this handle

**`tryPublish` normalization:** Missing `messageId`, `correlationId`, or `occurredAtUtc` are filled with `crypto.randomUUID()` / `new Date().toISOString()` before `bus.publish`. Validation and policy still run on the normalized message.

**`tryPublish` outcomes (0.2.0+):** Uses `bus.attemptPublish` internally.

| Outcome | `AckResult` |
|---------|-------------|
| Delivered | `accepted: true` |
| Duplicate `messageId` within dedupe window | `accepted: false`, `errorCode: 'dedupe'` |
| Validation / policy / registry failure | `accepted: false`, `errorCode: 'delivery'` |

**0.1.4 behavior:** dedupe could surface as `accepted: true` even when the bus dropped the message. This repo enables host dedupe (`windowMs: 5000`); retries with the same `messageId` within 5s are rejected at the bridge.

**Conflict policies** (`CreateHostBridgeOptions.onConflict`, default `'throw'`):

- `'throw'` — if a valid bridge already exists on `window`, throws `HostBridgeError`
- `'return-existing'` — returns existing handle if shape matches same `appId`, same `bus` reference, same `remotes` array, and `stateSync` options deep-equal via `JSON.stringify`
- `'replace'` — disposes prior valid handle or deletes invalid `window.__MFE_BRIDGE__`, then installs the new one

**Validation helper:** `isValidMfeBridgeHandle(value)` performs structural checks (protocol version, `appId` string, `remotes` array, `getBus` / `tryPublish` / `dispose` functions).

**SSR and non-browser runtimes:** When `typeof window === 'undefined'`, `createHostBridge` still returns a full **`MfeBridgeHandle`** (bus, `tryPublish`, `dispose`, state sync) but **does not** read or write `window.__MFE_BRIDGE__`. Remotes that rely on the global handle must run in a browser context after the shell has attached the bridge.

---

## 4. Message contracts (types + Zod)

Types are `z.infer<>` of the schemas in `src/schemas/*.schema.ts`. **Every published message must pass** the Zod schema registered under `messageName` in `CreateBusOptions.validators`, unless `allowUnregisteredMessageNames: true`.

### 4.1 `MessageBase` (all kinds)

From `MessageBaseSchema` (`strict` objects):

| Field | Constraints |
|--------|----------------|
| `messageName` | string, min length 1 |
| `messageVersion` | integer, positive |
| `messageId` | UUID string |
| `correlationId` | UUID string |
| `causationId` | optional UUID |
| `source` | string, min length 1 (publisher identity; used with `TopicRegistry`) |
| `target` | optional string, min length 1 — **subscriber routing** (see §6 and §7) |
| `occurredAtUtc` | `z.string().datetime({ offset: true })` — ISO datetime **with offset** |
| `kind` | `'event' \| 'command' \| 'query' \| 'state' \| 'user-context'` |
| `sensitivity` | `'public' \| 'internal' \| 'restricted'` |
| `validationDescriptor` | optional strict object with optional `required`, `min`, `max` |

### 4.2 Kind-specific fields

- **Event** (`EventMessageSchema`): `kind: 'event'`, `eventKind` (string), `payload` unknown.
- **Command** (`CommandMessageSchema`): `kind: 'command'`, `commandName`, `payload`, optional `ackTimeoutMs`.
- **Query** (`QueryMessageSchema`): `kind: 'query'`, `queryName`, `payload`, optional `expectedResult`, optional `timeoutMs`.
- **State** (`StateMessageSchema`): `kind: 'state'`, `stateKey`, `operation` (`replace` \| `patch` \| `remove` \| `reset`), `revision` (non-negative int), `payload` unknown.
- **User context** (`UserContextMessageSchema`): `kind: 'user-context'`, `payload` matching `UserContextSchema` (`userId`, `displayName`, `rolesForUi`, optional `avatarUrl`, `tenantId`, `locale`, `featureFlags`, `sessionVersion`).

**Schema-only timeout fields:** `CommandMessage.ackTimeoutMs` and `QueryMessage.timeoutMs` are **part of the Zod contract only**. The bus **does not** read them; there is no built-in ACK scheduler or query deadline beyond **`bus.request(..., timeoutMs)`**, which controls how long the caller waits for a response whose **`causationId`** matches the request **`messageId`**. If you need ACK deadlines or query SLA semantics, implement them in subscribers or shell orchestration using those payload fields explicitly.

Exported schema symbols include: `MessageBaseSchema`, `MessageKindSchema`, `SensitivitySchema`, `EventMessageSchema`, `CommandMessageSchema`, `QueryMessageSchema`, `StateMessageSchema`, `StateOperationSchema`, `UserContextSchema`, `UserContextMessageSchema`.

### 4.3 Extending schemas for domain topics

Production code should **extend** base schemas with stricter `payload` (and optionally literal `messageName` / `stateKey`), as in tests:

- `EventMessageSchema.extend({ payload: z.object({ ... }) })`
- `StateMessageSchema.extend({ stateKey: z.literal('person'), payload: PersonSchema })`

Register the **extended** schema in `validators[messageName]`.

---

## 5. `createBus(options)` — `CreateBusOptions`

| Option | Type | Behavior |
|--------|------|-----------|
| `appId` | `string` | Stored on `bus.appId`; default `subscriberId` for `subscribe()` when `subscriberId` omitted |
| `defaultSubscriberId` | `string?` | Overrides default subscriber id for subscriptions |
| `dispatch` | `'sync' \| 'microtask'` | Default `'microtask'`. `sync` runs handlers before `publish` returns; `microtask` defers |
| `dedupe` | `{ enabled: true; windowMs: number }?` | Drops duplicate `messageId` within window |
| `validators` | `Readonly<Record<string, ZodTypeAny>>` | **Required** key: `messageName` → Zod schema |
| `policy` | `(message: MessageBase) => void?` | Composed **after** optional default sensitivity policy |
| `registry` | `TopicRegistry?` | Publisher/subscriber ACL + version window per topic |
| `allowUnregisteredMessageNames` | `boolean?` | If `true`, unknown `messageName` skips schema validation |
| `messageTtlMs` | `number?` | If set, rejects stale `occurredAtUtc` vs `Date.now()` |
| `enableDefaultSensitivityPolicy` | `boolean?` | Default `true`. If `true`, **`sensitivity: 'restricted'`** throws `BusPolicyError` |
| `onDispatchError` | `(error: unknown) => void?` | Swallows errors from `publish` / `request` publish leg instead of throwing |
| `onSubscriberError` | `(error: unknown) => void?` | Async handler rejections; falls back to `onDispatchError` then `console.error` |
| `onDedupe` | `(message: MessageBase) => void?` | Called once when `attemptPublish` / internal publish path hits dedupe (0.2.0+) |
| `failFastOnDispatchError` | `boolean?` | If `true`, `request()` rejects immediately when publish fails under `onDispatchError` instead of waiting for timeout (0.2.0+) |
| `observability` | `ObservabilityAdapter?` | Hooks: `onPublish`, `onDeliver`, `onError`, `onRequestTimeout`; `ConsoleObservabilityAdapter` for local dev (0.2.0+) |

### 5.1 `request`, dedupe, and `onDispatchError`

`bus.request` first registers a pending waiter for **`req.messageId`**, then publishes via the internal publish pipeline.

**0.2.0+ publish failure during `request`:** If publish is rejected (validation, dedupe, policy, and so on), the coordinator **`cancelRequest`** clears the waiter. With **`failFastOnDispatchError: true`** and **`onDispatchError`**, the `request` promise rejects immediately. Otherwise behavior depends on whether an error handler swallowed the failure (see below).

**`onDispatchError` without `failFastOnDispatchError`:** When **`onDispatchError`** is set and synchronous preparation fails, **`onDispatchError`** runs and **`publish` returns without delivery**. The **`request`** waiter may remain until **timeout** (default **5000** ms) unless **`failFastOnDispatchError: true`**.

**Dedupe during `request` (0.2.0+):** Duplicate `messageId` cancels the pending waiter (no silent success). Prefer unique `messageId` per request.

**Typing (0.2.1):** Handlers use **`(message: MessageBase) => void | Promise<void>`**. Narrow with your topic Zod schema in the handler. **`request(req, timeoutMs?)`** without a third argument resolves **`Promise<MessageBase>`**; pass **`ZodType<TRes>`** as the third argument for **`Promise<TRes>`**.

**`Bus` API**

- `publish(message)` — validates, dedupes, policy, registry, hooks, then queues delivery (dedupe is silent on this path)
- `attemptPublish(message)` — same pipeline; returns **`PublishOutcome`**: `'delivered' | 'dedupe' | 'rejected'` (0.2.0+)
- `request(req, timeoutMs?, responseValidator?)` — registers waiter keyed by **`req.messageId`** as causation, publishes `req`, resolves first message whose **`causationId` equals `req.messageId`**. Default timeout **5000** ms. Optional `responseValidator` Zod parse on result. **Rejects** if resolved message’s `causationId !== req.messageId` (defensive). Does **not** correlate only by `correlationId` alone (see tests).
- `subscribe(messageName, handler, options?)` — handler receives **`MessageBase`**; returns `Unsubscribe`
- `observeAll(handler)` — all messages after validation path
- `registerBeforeDeliver(handler)` — synchronous hook before queue (used by state sync)
- `dispose()` — clears listeners and pending requests

**Errors**

- `BusValidationError` — validation / timeout / delivery semantics; has `code: BusErrorCode`
- `BusPolicyError` — policy / registry; has `code`
- `HostBridgeError` — bridge lifecycle / global conflict; **`code`** is one of **`'conflict'`** (bridge already present or incompatible reuse), **`'invalid-global'`** (`window.__MFE_BRIDGE__` set to a non-handle), **`'mismatch'`** (`onConflict: 'return-existing'` but options differ from the existing handle)

`BusErrorCode`: `'validation' | 'unauthorized' | 'incompatible-version' | 'delivery' | 'timeout' | 'dedupe' | 'unknown'`.

**Ack / Nack** (`envelopes.ts`): `AckResult` is discriminated union `accepted: true` vs `false` with `errorCode`, `message`, `receivedAtUtc`.

---

## 6. Targeted delivery (`target` + `subscriberId`)

Handlers only receive an event if:

1. `detail.messageName === messageName` passed to `subscribe`, and  
2. Either `detail.target` is **undefined** (broadcast), **or** `detail.target === subscriberId` for that subscription.

`subscriberId` defaults to `defaultSubscriberId ?? appId`.

**Patterns from tests**

- Host broadcasts to all remotes: omit `target` on message; each remote subscribes with its own `subscriberId`.
- Host → one remote: set `message.target` to that remote’s `subscriberId`.
- Remote → host: host subscribes with default id (host `appId` / `defaultSubscriberId`); remote publishes with `target` set to the host id (this repo: **`main-host`**). Prefer **`handle.appId`** from **`window.__MFE_BRIDGE__`** (see **§7**).

---

## 7. Module Federation names vs bus identity (`source`, `target`, `subscriberId`)

There is **no automatic “who am I?”** from Webpack or Module Federation. Federation exposes **build-time** remote names (for example in `remotes` / `exposes`). **The platform bus does not read those.** `appId` and participant ids on the bus are **plain strings** you agree on and pass into `provideBus`, `subscribe`, and `publish`.

Strings like **`mf_remote_a`** vs **`mf_remote_b`** on the bus are whatever you **standardize** (often aligned with federation names for human sanity, but **not** wired automatically).

### 7.1 What actually registers identities?

**Host bus** — `createBus` / `provideBus`:

- **`appId`** — default identity for this runtime side of the bus (also the default **`subscriberId`** when `subscribe` omits one, unless **`defaultSubscriberId`** overrides it).
- **`defaultSubscriberId`** (optional) — overrides that default subscriber id for subscriptions.

**Host bridge** — `provideHostBridge({ remotes: [...] })`:

- Puts **`window.__MFE_BRIDGE__`** with **`appId`**, **`remotes`**, **`getBus()`**, and the rest of **`MfeBridgeHandle`**.
- The **`remotes`** array is **metadata** (“documents intent”); the **core** library does **not** use it as an automatic ACL for routing. Routing is done with **`target`** + **`subscriberId`** (see §6).

**“Registration”** in practice: the host configures **bus + bridge**; each remote attaches to the **same** `Bus` via **`getBus()`** and picks a **`subscriberId`** when calling **`subscribe`** (and publishes **`source`** values your team defines).

### 7.2 How does the host know who sent a message?

Publishers set **`source`** on the message (`MessageBase`). That is **convention**, not proof — the library does **not** authenticate **`source`** (see §14).

### 7.3 How is the recipient chosen (remote B vs remote C vs host)?

Delivery uses **`target`** (optional) and each subscription’s **`subscriberId`**:

- If **`target`** is **omitted** → **broadcast** for that `messageName`: every subscriber to that topic receives it (subject to optional **`TopicRegistry`** rules).
- If **`target`** is set → only subscribers whose **`subscriberId`** equals **`target`** receive it.

Relevant logic in `bus.ts`:

```204:212:mfe-platform-communication/src/core/bus.ts
      const listener: Listener = (event: Event) => {
        const ce = event as CustomEvent<MessageBase>;
        const detail = ce.detail;
        if (detail.messageName !== messageName) {
          return;
        }
        if (detail.target !== undefined && detail.target !== subscriberId) {
          return;
        }
```

The **recipient** is whoever subscribed with that **`subscriberId`**. The host typically aligns **`appId`** and **`defaultSubscriberId`** (this repo: **`main-host`**); remote B uses **`subscribe(..., { subscriberId: 'mf_remote_b' })`**. To reach only B, **`publish`** with **`target: 'mf_remote_b'`**.

### 7.4 Can a remote read host id and remote list for `target`?

**Yes.** After resolving **`window.__MFE_BRIDGE__`** to an **`MfeBridgeHandle`**, read **`handle.appId`** (typical **`target`** for “message to shell”) and **`handle.remotes`** (expected remote ids the host configured). Set **`target`** accordingly when publishing. That list is whatever the host passed to **`provideHostBridge`** — keep it **in sync** with how each remote calls **`subscribe({ subscriberId: '...' })`**. If remotes are added or renamed at runtime, you still need an agreed contract (or shell-mediated messaging) beyond the static **`remotes`** array.

```typescript
export interface MfeBridgeHandle {
  readonly protocolVersion: typeof MFE_BRIDGE_PROTOCOL_VERSION;
  readonly appId: string;
  readonly remotes: readonly string[];
  readonly stateSync?: StateSyncAttachOptions;
  readonly getBus: () => Bus;
  readonly getSnapshot?: (stateKey: string) => unknown;
  tryPublish: (message: MessageBase) => AckResult;
  dispose: () => void;
}
```

### 7.5 Summary

| Concern | Mechanism |
|---------|-----------|
| Who am I on the bus? | Strings you configure; not inferred from federation |
| Routing / recipient | **`message.target`** vs subscription **`subscriberId`** |
| Sender hint | **`message.source`** (conventional) |
| Discovering ids for targeting | **`window.__MFE_BRIDGE__.appId`** and **`.remotes`**, plus your own docs or dynamic contracts if remotes change at runtime |

---

## 8. `TopicRegistry`

`TopicRegistry` registers `TopicRegistration` per `messageName`. **`allowedSubscribers`** / **`allowedPublishers`** compare against the same conventional strings as **`subscribe({ subscriberId })`** and **`message.source`** (**§7**).

- `allowedPublishers` — if set, `message.source` must be listed
- `allowedSubscribers` — if set, `subscribe`’s `subscriberId` must be listed
- `minMessageVersion` / `maxMessageVersion` — inclusive bounds on `message.messageVersion`

Throws `BusPolicyError` with codes `'unauthorized'` or `'incompatible-version'`.

---

## 9. State synchronization (`attachStateSync` / `provideHostBridge` `stateSync`)

When `createHostBridge` receives `stateSync` with `enabled: true`, it calls `attachStateSync(bus, options)` which registers `registerBeforeDeliver`. For each incoming `kind === 'state'` message it updates an in-memory revision and snapshot map per `stateKey`.

**Operations**

- `replace` — set revision + payload snapshot (subject to conflict strategy)
- `patch` — deep-merge object payloads (null removes keys); then treated as synthetic `replace`
- `remove` — delete key from maps
- `reset` — revision `0`, snapshot removed

**Conflict strategies** (`conflictStrategy`, default `'last-writer-wins'`)

- `'last-writer-wins'`
- `'reject-if-stale'` — throws `BusValidationError` if incoming `revision <=` current
- `'custom'` — `customConflict(ctx) => 'accept' | 'reject'`

Coordinator exposes `getRevision(stateKey)`, `getSnapshot(stateKey)` → **`unknown`**, `dispose()`. When state sync is attached, **`MfeBridgeHandle.getSnapshot`** delegates to the coordinator (0.2.0+).

**This monorepo:** `provideHostBridge` does **not** enable `stateSync`; `getSnapshot` is unused.

---

## 10. Angular host application

### 10.1 Providers

From `@lkovari/microfrontend-platform-communication/angular`:

- `BUS_TOKEN` — `InjectionToken<Bus>`
- `provideBus(options: CreateBusOptions): EnvironmentProviders` — registers bus; **`DestroyRef.onDestroy`** calls **`bus.dispose()`** (0.2.0+)
- **`injectBus(): Bus`** — `inject(BUS_TOKEN)`
- `HOST_BRIDGE_TOKEN` — `InjectionToken<MfeBridgeHandle>`
- `provideHostBridge(options): EnvironmentProviders` where `options` is `Omit<CreateHostBridgeOptions, 'bus' | 'appId'>` — **`DestroyRef.onDestroy`** calls **`bridge.dispose()`** (0.2.0+)
- **`injectHostBridge(): MfeBridgeHandle`** — `inject(HOST_BRIDGE_TOKEN)` (0.2.0+)
- **`provideRemotePlatformBus(): EnvironmentProviders`** — validates **`window.__MFE_BRIDGE__`** and provides **`BUS_TOKEN`** for federated remotes (0.2.0+); optional alternative to a custom remote adapter

`provideHostBridge`’s factory **`inject(BUS_TOKEN)`**, so **`provideBus` must be registered** before **`provideHostBridge`** in `ApplicationConfig.providers`.

### 10.2 Services

- **`BusService`** (`providedIn: 'root'`) — requires `BUS_TOKEN`.
  - `publish`, `request` (overload with optional `ZodType` third arg)
  - `messages$(messageName, subscribeOptions?)` → **`Observable<MessageBase>`** (0.2.1)
  - `observeAll$()`, `registerBeforeDeliver()`, `dispose()` (0.2.0+)
- **`HostBridgeService`** — requires `HOST_BRIDGE_TOKEN`.
  - `tryPublish`, `getBus()`

### 10.3 Suggested `app.config.ts` shape

Use one shared **`validators`** map for every `messageName` the shell and remotes may exchange. Host **`appId`** / **`defaultSubscriberId`** should match the shell’s **`subscribe({ subscriberId })`** identity.

Register **narrow Zod** schemas per topic (extend base schemas from `/schemas`). Optional **`TopicRegistry`** via `registry` on `provideBus`.

### 10.4 Boot order and HMR

If `createHostBridge` runs twice with default `onConflict: 'throw'`, you get `HostBridgeError`. This repo uses **`onConflict: 'return-existing'`**. Avoid registering **`provideBus`** on a short-lived injector if the bus must survive route changes — root **`ApplicationConfig`** is correct for the shell.

### 10.5 This monorepo — host `app.config.ts` (`main-host`)

Real wiring: `nx-mf-df/apps/main-host/src/app/app.config.ts`.

```typescript
provideBus({
  appId: SHELL_HOST_ID,              // 'main-host'
  defaultSubscriberId: SHELL_HOST_ID,
  dispatch: 'microtask',
  validators: platformMessagingValidators,
  dedupe: { enabled: true, windowMs: 5000 },
  registry: createPlatformMessagingTopicRegistry(),
  allowUnregisteredMessageNames: false,
}),
provideHostBridge({
  remotes: [MF_REMOTE_A_ID, MF_REMOTE_B_ID, MF_REMOTE_C_ID, MF_REMOTE_D_ID],
  onConflict: 'return-existing',
}),
{ provide: PLATFORM_PARTICIPANT_ID, useValue: SHELL_HOST_ID },
providePlatformMessageListenerBootstrap(),
provideDemoShellH2rQueryRemoteHandlerBootstrap(),
```

Validators and registry live in **`@nx-mf-df/contracts-platform-messaging`** (`platformMessagingValidators`, `createPlatformMessagingTopicRegistry()`).

### 10.6 This monorepo — remote / federated code

Federated remotes (**`mf_remote_*`**) do **not** call **`provideBus`**. They use **`RemotePlatformBusService`** (`common-ui-lib`), which polls **`window.__MFE_BRIDGE__`** via **`getUsableWindowBridge()`** and exposes **`getSharedBus()`**, **`tryPublish()`**, **`getHostAppId()`**, **`getRemoteTargets()`**.

**`PLATFORM_PARTICIPANT_ID`** is set per app (`mf_remote_a`, …) for standalone dev servers. **`PlatformMessageListenerService`** resolves **`subscriberId`** from the route (`/mf_remote_a`, …) or that token; the history panel header shows **`viewingParticipantId`** (e.g. `Platform messages · mf_remote_a`).

**`MessageSenderService`:** host path uses **`HOST_BRIDGE_TOKEN.tryPublish`**; remote path uses **`RemotePlatformBusService.tryPublish`**. Only **`accepted: true`** appends to session replay storage.

**Optional library helper:** `provideRemotePlatformBus()` instead of **`RemotePlatformBusService`** if you prefer **`BUS_TOKEN`** injection without polling — not used in this repo today.

---

## 11. Angular remote applications

Remotes loaded into the **same** page runtime as the shell should **not** construct an isolated bus for cross-MFE traffic. Instead:

1. After shell bootstrap, read `window.__MFE_BRIDGE__`.
2. Prefer **`isValidMfeBridgeHandle`** or this repo’s **`getUsableWindowBridge()`** before use.
3. Use **`handle.getBus()`** for `publish` / `subscribe` / `request`, **or** `tryPublish` if you must avoid throws (validation → **`Nack`** with **`errorCode: 'delivery'`**, dedupe → **`'dedupe'`**).

**`subscriberId` contract:** Pass `{ subscriberId: '<remote-id>' }` matching host **`provideHostBridge({ remotes })`** and **`target`** on directed messages. This repo uses **`mf_remote_a`**, **`mf_remote_b`**, **`mf_remote_c`**, and **`mf_remote_d`**. For A/B/C the `remotes` list is the federated SameOrigin participants. For D it is metadata only: D does not attach to `window.__MFE_BRIDGE__`.

**Remote D:** iframe app on port **4204**. It is not a Native Federation remote. Host and D use CrossOrigin transport (`createCrossOriginTransport` + `createTransportBus`) with an exact `peerOrigin`. A/B/C stay on the default in-process SameOrigin bridge. Query and command handlers for D run inside the iframe app. The host shell stays `main-host` on `/mf_remote_d`.

**Handlers:** Subscribe with **`(message: MessageBase) => void`** and **`yourSchema.safeParse(message)`** — see **`registerPlatformMessageHandler`** in `contracts-platform-messaging`.

**Request–response demo:** Shell **`DemoShellH2rQuerySuiteComponent`** calls **`bus.request(req, 120_000, demoShellH2rQueryResultSchema)`**. Remotes handle **`demo:shell:h2r:query`** via **`DemoShellH2rQueryRemoteHandlerService`**.

**Validators:** Remotes share the host **`Bus`**; schemas are host **`provideBus({ validators })`** only.

**Standalone remote dev (no shell):** Bridge unavailable banner; no local **`provideBus`** in this PoC.

See **§10.5–10.6** for file paths.

---

## 12. Request–response pattern (any consumer on shared bus)

1. Caller builds request message `req` with unique `messageId`.
2. Caller uses `bus.request(req, timeoutMs?, responseZod?)`.
3. Responder subscribes to the **request** `messageName` and, in handler, publishes a **response** message whose **`causationId` is exactly `req.messageId`** (see `RequestResponseCoordinator`).
4. Response `messageName` can differ from request’s; coordinator matches on **`causationId`** only.
5. Optional third argument validates the response with Zod; failure becomes `BusValidationError`.

**Not supported as completion signal:** response that only echoes `correlationId` without correct `causationId` (tests show timeout).

If the request’s **`publish`** leg is swallowed by **`onDispatchError`** or the message is dropped by **dedupe**, the **`request`** promise still behaves as in **§5.1** (typically timeout unless a response arrives).

---

## 13. React and Vue (same bus semantics)

- **React** (`@lkovari/microfrontend-platform-communication/react`): **`BusProvider`**, **`HostBridgeProvider`**, **`useBus`**, **`useSubscribe(messageName, handler, subscribeOptions?)`** — handler receives **`MessageBase`** (narrow with Zod), **`usePublish()`**.
- **Vue** (`@lkovari/microfrontend-platform-communication/vue`): **`createBusPlugin`** before **`createHostBridgePlugin`**; **`useSubscribe`** same **`MessageBase`** contract as core.

Same **host vs remote** rules: one shared bus per page coordination layer. Non-Angular remotes in the same page still use **`window.__MFE_BRIDGE__`** / **`getBus()`** unless they are children of a React/Vue provider tree that already owns the bus.

---

## 14. Security and sensitivity

- Default policy **blocks** `sensitivity: 'restricted'` on the bus (`BusPolicyError` / Nack path).
- This library does **not** encrypt payloads, **does not** authenticate `source` strings, and **does not** sandbox remotes. Treat `source` / `subscriberId` as **convention**, not cryptographic proof. Enforce trust boundaries in the shell or backend.

---

## 15. Operational checklist for integrators

1. Install package + `zod`; configure TypeScript **`moduleResolution`** so `exports` resolve (see **§2.1**).
2. Define versioned **`messageName`** strings and Zod schemas; extend base schemas from this package.
3. Standardize bus participant strings (**`appId`**, **`defaultSubscriberId`**, **`subscriberId`**, **`source`**, **`target`**) independently of Module Federation remote names; keep **`provideHostBridge({ remotes })`** in sync with each remote’s **`subscribe({ subscriberId })`** (**§7**).
4. **Host:** `provideBus` + `provideHostBridge({ remotes: [...] })` in `ApplicationConfig`.
5. **Host:** subscribe with `subscriberId` matching shell identity; remotes subscribe with their remote ids.
6. **Remotes:** resolve `window.__MFE_BRIDGE__`, use `getBus()` or `tryPublish`; use **`handle.appId`** / **`handle.remotes`** when choosing **`target`** (**§7**).
7. Use **`target`** only when you need point-to-point delivery on a shared bus.
8. For request–response, wire **`causationId`** to the request’s **`messageId`**.
9. If you use **`onDispatchError`**, set **`failFastOnDispatchError: true`** on **`provideBus`** when **`request()`** should reject immediately on publish failure (§5.1).
10. Handle **`tryPublish`** **`errorCode: 'dedupe'`** when dedupe is enabled; do not treat as success.
11. **`subscribe` / `messages$`:** narrow **`MessageBase`** with Zod per topic (0.2.1).
12. **`nx-mf-df`:** apply the **pnpm patch** (§1.1) before Native Federation builds.
13. Angular **`provideBus` / `provideHostBridge`** auto-**`dispose()`** on injector destroy (0.2.0+); keep host providers at app root.

---

## 16. Source map to repository layout

Published code is built from **`mfe-platform-communication/`**:

- `src/core/` — `bus.ts`, `host-bridge.ts`, `dispatcher.ts`, `registry.ts`, `policy.ts`, `dedupe.ts`, `request-response.ts`, `state-sync.ts`, `errors.ts`
- `src/contracts/` — Type exports
- `src/schemas/` — Zod exports
- `src/angular/` — Angular DI adapters
- `src/react/`, `src/vue/` — other framework adapters
- `test/` — behavioral specification (`bus.spec.ts`, `host-bridge.spec.ts`, …)

---

## 17. Quick symbol index (import paths)

| Need | Import from |
|------|----------------|
| `createBus`, `Bus`, `attemptPublish`, `PublishOutcome`, `TopicRegistry`, `createHostBridge`, `ObservabilityAdapter`, `ConsoleObservabilityAdapter`, errors | `@lkovari/microfrontend-platform-communication/core` |
| Message types, `AckResult` | `@lkovari/microfrontend-platform-communication/contracts` |
| Zod schemas | `@lkovari/microfrontend-platform-communication/schemas` |
| All three above | `@lkovari/microfrontend-platform-communication` (root) |
| Angular providers, `injectBus`, `injectHostBridge`, `provideRemotePlatformBus`, services | `@lkovari/microfrontend-platform-communication/angular` |
| React adapters | `@lkovari/microfrontend-platform-communication/react` |
| Vue plugins and composables | `@lkovari/microfrontend-platform-communication/vue` |

---

## 18. `nx-mf-df` project map (this monorepo)

| Concern | Location |
|---------|----------|
| Package version + patch | `nx-mf-df/package.json`, `pnpm-workspace.yaml`, `patches/@lkovari__…@0.2.1.patch` |
| Participant IDs | `libs/contracts-platform-messaging/src/lib/participant-ids.ts` (`main-host`, `mf_remote_*`) |
| Validators + `TopicRegistry` | `libs/contracts-platform-messaging/src/lib/platform-messaging-bus-config.ts` |
| Domain schemas / factories | `libs/contracts-platform-messaging/src/lib/platform-message/`, `demo-shell-h2r-query/` |
| Handler registration helper | `libs/contracts-platform-messaging/src/lib/feature-handler.template.ts` |
| Host `ApplicationConfig` | `apps/main-host/src/app/app.config.ts` |
| Remote `ApplicationConfig` (no `provideBus`) | `apps/mf_remote_*/src/app/app.config.ts` |
| Bridge polling + `tryPublish` | `libs/common-ui-lib/.../remote-platform-bus.service.ts`, `mfe-window-bridge.util.ts` |
| Send path | `message-sender.service.ts` |
| Listen + history UI | `platform-message-listener.service.ts`, `platform-message-history-panel.component.*` |
| Demo query UI + `request` | `demo-shell-h2r-query-suite.component.ts`, `demo-query-queue.service.ts` |
| Remote query handler | `demo-shell-h2r-query-remote-handler.service.ts` |
| Session replay (late subscribe) | `platform-message-replay.storage.ts` |
| Hungarian overview | [`nx-mf-comm-info.md`](nx-mf-comm-info.md) |
| Upgrade changelog | [`CHANGELOG-2026-05-24.md`](CHANGELOG-2026-05-24.md) |

### Registered topics in this repo

| `messageName` | Publishers (registry) | Subscribers |
|---------------|----------------------|-------------|
| `platform.message.v1` | all participants | all participants |
| `demo:shell:h2r:query` | `main-host` | `mf_remote_a/b/c/d` |
| `demo:shell:h2r:query:result` | remotes | `main-host` |

Native Federation: remotes A/B/C expose a root component into **`main-host`** routes; those participants share one tab, one bus, one **`window.__MFE_BRIDGE__`**. Remote D is an iframe with its own bus and CrossOrigin transport.

---

This document, together with the library’s published tests and **§18**, is sufficient to reproduce **Angular host + federated remote** wiring in this monorepo against **@lkovari/microfrontend-platform-communication@^0.2.1**.
