import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/shared/links.dart';

/// Reads a pasted link.
class InvitationLinkViewModel extends Notifier<void> {
  @override
  void build() {}

  /// The screen the link leads to, or null when it is none of ours.
  String? routeOf(String link) => routeOfLink(link);
}

/// The view model of the pasted link.
final invitationLinkViewModelProvider =
    NotifierProvider.autoDispose<InvitationLinkViewModel, void>(
      InvitationLinkViewModel.new,
    );
