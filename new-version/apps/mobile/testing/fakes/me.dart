import 'package:mobile/domain/models/me.dart';

/// Somebody in [organizations] organizations.
Me testMe({int organizations = 1, bool isChosen = true}) => Me(
  id: 'user-1',
  email: 'sara@example.com',
  name: 'Sara',
  activeOrganizationId: isChosen && organizations > 0 ? 'org-1' : null,
  createsGroups: true,
  organizations: [
    for (var i = 1; i <= organizations; i++)
      Organization(
        id: 'org-$i',
        name: 'Organization $i',
        role: OrganizationRole.values[(i - 1) % 3],
      ),
  ],
);
