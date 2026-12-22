# Adding a cross-MFE message

1. Add `message-names.ts` with a versioned `messageName` string.
2. Add `{name}.schema.ts` extending the correct base schema from `@lkovari/microfrontend-platform-communication/schemas` for one `MessageKind` only.
3. Optionally add `{name}.factory.ts` for typed builders.
4. Register the schema in `platformMessagingValidators` and an ACL row in `platformMessagingTopicRegistrations` inside `platform-messaging-bus-config.ts`.
5. In the owning feature (or shell), subscribe with `registerPlatformMessageHandler` from `feature-handler.template.ts`, using `subscriberId` aligned with `participant-ids.ts` and `provideHostBridge({ remotes })`.
6. Publish via `MessageSenderService` / `RemotePlatformBusService` or `bus.request` for queries; query replies must set `causationId` to the request `messageId`.

Do not overload `platform.message.v1` for commands, queries, state, or user-context.
