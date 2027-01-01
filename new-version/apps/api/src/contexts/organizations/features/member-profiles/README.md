# Member profiles

What an organization keeps of each member, and what colleagues see of each other.

## Responsibilities

- The handle of each member, and finding a colleague by it.
- The text that somebody writes about themselves.
- Which notice about recording somebody has confirmed ([organization-settings](../organization-settings/README.md) asks for it).

Not responsible for: the name and the language (`authentication`, they are the same everywhere), roles ([members](../members/README.md)).

**Still missing:**

- The picture. `pictureFileId` is in the contract, but there are no files yet: any ID is refused with `FILE_NOT_USABLE`, and `null` is accepted, because there is none. The feature for files adds the column, checks that the file is a picture of this person in this organization, and returns `pictureUrl`.
- Who is online. `online` is always `false` and `lastSeenAt` is missing, until the feature for presence answers it.

## Public API

| Name                                                      | Kind    | Purpose                                                                  |
| --------------------------------------------------------- | ------- | ------------------------------------------------------------------------ |
| `MemberProfiles.give`, `giveLater`, `addedWith`, `remove` | Service | Begins and ends a profile with its membership                            |
| `MemberProfiles.change`                                   | Service | The handle and the right to make groups                                  |
| `MemberProfiles.noticeReader`, `confirmRecording`         | Service | What somebody knows about recording                                      |
| `People.of`, `membersAmong`, `createsGroups`              | Service | Names and handles for other areas, who is a member, and who makes groups |

## Business rules

1. A handle has 2 to 32 letters and digits of any script, `.`, `_` and `-`. It is unique in the organization, and upper and lower case count as the same (`MEMBER_HANDLE_TAKEN`).
2. Everybody has one: it is made from the part of the address before the `@`, with a number when somebody has it. Owners and admins change it, and nobody changes their own.
3. A colleague is found by the whole handle or by ID, up to 100 at once. A part of a handle finds nobody: a member can't read the whole list. Who isn't here is left out, without a word.
4. Colleagues never see an address.
5. A profile belongs to one organization. Somebody who is in two has two, and leaving deletes one.
6. The owner of a new customer gets the profile from a job (`give-member-profile`), because that transaction belongs to no organization. Whoever is faster than the job gets it at their first look.

## Data

`organizations.member_profiles`. A change by the person is in the audit log as `member-profile.changed`, with the names of the fields only.

Personal data: handle, text, and which notice they confirmed; kept until they leave.

## Dependencies

None.
