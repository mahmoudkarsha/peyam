# chat

What the people of an organization write and show to each other.

Level 3: it may ask `organizations` and `authentication`. `calls` and `operations` may ask it ([the levels](../../../docs/architecture.md#context-map)).

## Glossary

| Word      | What it means here                                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| File      | Something that a person uploaded: for a message, or as a picture. A recording of a call is never a file                                   |
| Room      | How much an organization can still store                                                                                                  |
| Online    | Somebody has the app open on at least one device: from the first live connection until the last one ends, or a minute after it went quiet |
| Last seen | When the last connection of somebody ended                                                                                                |

## Features

- [files](features/files/README.md): uploads, the check for viruses, who may see a file, and how much an organization stores.
- [presence](features/presence/README.md): who is online, and who was here when.
