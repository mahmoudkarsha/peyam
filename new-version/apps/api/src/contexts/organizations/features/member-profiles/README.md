# Member profiles

What an organization keeps of each member, and what colleagues see of each other.

## Responsibilities

- The handle of each member, and finding a colleague by it.
- The text that somebody writes about themselves, and which file is their picture.
- Which notice about recording somebody has confirmed ([organization-settings](../organization-settings/README.md) asks for it).

Not responsible for: the name and the language (`authentication`, they are the same everywhere), roles ([members](../members/README.md)).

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
7. A picture is a `READY` file that the person uploaded as `MEMBER_PICTURE`. Everybody in the organization sees it. The file before it is deleted, and the last one goes with the membership.

## Data

`organizations.member_profiles`. `picture_file_id` is a file of the area `chat`, without a foreign key. A change by the person is in the audit log as `member-profile.changed`, with the names of the fields only.

Personal data: handle, text, picture, and which notice they confirmed; kept until they leave.

## Dependencies

None. The area `chat` keeps the files and comes later, so it answers `MemberPictures` when the app starts.
