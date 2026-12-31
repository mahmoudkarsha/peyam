/**
 * Operations of the contract that have no code yet, while the old version moves (docs/migration/api.md). Whoever builds one takes it off.
 * The file goes with the last one.
 */
export const NOT_BUILT_YET: ReadonlySet<string> = new Set([
  // members
  "listMembers",
  "createMember",
  "getMember",
  "updateMember",
  "removeMember",
  "endMemberSessions",
  "endAllMemberSessions",
  "listMemberProfiles",
  "getMyMemberProfile",
  "updateMyMemberProfile",
  // organization-settings
  "getOrganizationSettings",
  "updateOrganizationSettings",
  "getRecordingNotice",
  "confirmRecordingNotice",
  // organization-overview
  "getOrganizationOverview",
  // organization-export
  "exportOrganization",
  // conversations
  "listConversations",
  "createConversation",
  "openDirectConversation",
  "getConversation",
  "updateConversation",
  "deleteConversation",
  "listConversationMembers",
  "addConversationMembers",
  "updateConversationMember",
  "removeConversationMember",
  // messages
  "listMessages",
  "sendMessage",
  "updateMessage",
  "deleteMessage",
  "updateReceipt",
  "listChanges",
  // files
  "createFile",
  "createFileUpload",
  "completeFileUpload",
  "getFile",
  "deleteFile",
  "getFileContent",
  // presence
  "listPresences",
  // notifications
  "getPushSettings",
  "createPushSubscription",
  "deletePushSubscription",
  "createPushDevice",
  "deletePushDevice",
  // live-tickets
  "createLiveTicket",
  // calls
  "listCalls",
  "startCall",
  "getCall",
  "joinCall",
  "rejectCall",
  "muteParticipant",
  "removeParticipant",
  "endCall",
  "getRelayCredentials",
  "receiveMediaServerEvent",
  // recordings
  "listRecordings",
  "getRecording",
  "deleteRecording",
  "createRecordingLink",
  "listRecordingAccesses",
]);
