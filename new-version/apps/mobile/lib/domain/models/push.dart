/// Where notifications on this phone stand.
enum PushStatus {
  /// The app or the server has none: nothing is offered.
  unavailable,

  /// The person wasn't asked yet.
  ask,

  /// Switched off, or "not now".
  off,

  /// This phone is registered.
  on,

  /// The phone refuses them.
  denied,
}

/// Where a tapped notification leads.
typedef PushTarget = ({String organizationId, String conversationId});
