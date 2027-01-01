# File access

Who may see a file because of the chat.

## Responsibilities

- Answering it for one person and one file.

Not responsible for: the files, and who uploaded them.

## Public API

| Name             | Kind    | Purpose                                                 |
| ---------------- | ------- | ------------------------------------------------------- |
| `ChatFileReader` | Service | Nobody calls it: it answers `FileAudience` of the files |

## Business rules

1. Who is in a conversation sees the files of its messages that came after they joined, until a message is deleted.
2. Who is in a group sees its picture.
3. Nobody else sees them, also not the owner of the organization.

## Data

None of its own.

Personal data: None.

## Dependencies

- [files](../files/README.md): it gives them its answer when the app starts, because they come before the conversations.
