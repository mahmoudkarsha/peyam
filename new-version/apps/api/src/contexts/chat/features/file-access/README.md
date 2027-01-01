# File access

Who may see a file because of the chat.

## Responsibilities

- Answering it for one person and one file.

Not responsible for: the files, and who uploaded them.

## Public API

| Name                | Kind    | Purpose                              |
| ------------------- | ------- | ------------------------------------ |
| `FileAccess.maySee` | Service | For the feature that gives out files |

## Business rules

1. Who is in a conversation sees the files of its messages that came after they joined, until a message is deleted.
2. Who is in a group sees its picture.
3. Nobody else sees them, also not the owner of the organization.

## Data

None of its own. Personal data: none.

## Dependencies

None, so that the files can ask it and the messages can ask the files.
