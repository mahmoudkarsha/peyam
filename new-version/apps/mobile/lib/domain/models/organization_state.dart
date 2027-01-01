/// What the plan of the organization means for this person just now.
class OrganizationState {
  /// Nothing to say, until the API was asked.
  const OrganizationState({
    this.isReadOnly = false,
    this.paidUntil,
    this.readOnlyFrom,
  });

  /// The plan has ended: everything can be read, and nothing changed or sent.
  final bool isReadOnly;

  /// For owners in the days after the paid time: when it ended.
  final DateTime? paidUntil;

  /// For owners in those days: from when everything is read-only.
  final DateTime? readOnlyFrom;

  /// Whether an owner is to be told that the end is near.
  bool get isEnding => !isReadOnly && readOnlyFrom != null;
}
