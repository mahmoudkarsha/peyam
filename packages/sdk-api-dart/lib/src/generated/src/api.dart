//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'package:dio/dio.dart';
import 'package:sdk_api/src/generated/src/auth/api_key_auth.dart';
import 'package:sdk_api/src/generated/src/auth/basic_auth.dart';
import 'package:sdk_api/src/generated/src/auth/bearer_auth.dart';
import 'package:sdk_api/src/generated/src/auth/oauth.dart';
import 'package:sdk_api/src/generated/src/api/audit_log_api.dart';
import 'package:sdk_api/src/generated/src/api/calls_api.dart';
import 'package:sdk_api/src/generated/src/api/conversations_api.dart';
import 'package:sdk_api/src/generated/src/api/customer_organizations_api.dart';
import 'package:sdk_api/src/generated/src/api/customers_api.dart';
import 'package:sdk_api/src/generated/src/api/files_api.dart';
import 'package:sdk_api/src/generated/src/api/jobs_and_reports_api.dart';
import 'package:sdk_api/src/generated/src/api/live_tickets_api.dart';
import 'package:sdk_api/src/generated/src/api/members_api.dart';
import 'package:sdk_api/src/generated/src/api/messages_api.dart';
import 'package:sdk_api/src/generated/src/api/notifications_api.dart';
import 'package:sdk_api/src/generated/src/api/operator_settings_api.dart';
import 'package:sdk_api/src/generated/src/api/organization_export_api.dart';
import 'package:sdk_api/src/generated/src/api/organization_invitations_api.dart';
import 'package:sdk_api/src/generated/src/api/organization_overview_api.dart';
import 'package:sdk_api/src/generated/src/api/organization_settings_api.dart';
import 'package:sdk_api/src/generated/src/api/organizations_api.dart';
import 'package:sdk_api/src/generated/src/api/presence_api.dart';
import 'package:sdk_api/src/generated/src/api/profile_api.dart';
import 'package:sdk_api/src/generated/src/api/recordings_api.dart';
import 'package:sdk_api/src/generated/src/api/registration_api.dart';
import 'package:sdk_api/src/generated/src/api/subscriptions_api.dart';

class SdkApi {
  static const String basePath = r'https://api.example.com';

  final Dio dio;
  SdkApi({Dio? dio, String? basePathOverride, List<Interceptor>? interceptors})
    : this.dio =
          dio ??
          Dio(
            BaseOptions(
              baseUrl: basePathOverride ?? basePath,
              connectTimeout: const Duration(milliseconds: 5000),
              receiveTimeout: const Duration(milliseconds: 3000),
            ),
          ) {
    if (interceptors == null) {
      this.dio.interceptors.addAll([
        OAuthInterceptor(),
        BasicAuthInterceptor(),
        BearerAuthInterceptor(),
        ApiKeyAuthInterceptor(),
      ]);
    } else {
      this.dio.interceptors.addAll(interceptors);
    }
  }

  void setOAuthToken(String name, String token) {
    if (this.dio.interceptors.any((i) => i is OAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is OAuthInterceptor,
      ) as OAuthInterceptor).tokens[name] = token;
    }
  }

  /// Removes the OAuth token associated with the given [name].
  ///
  /// If no [OAuthInterceptor] is registered or no token exists for the given
  /// [name], this method has no effect.
  void removeOAuthToken(String name) {
    if (this.dio.interceptors.any((i) => i is OAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is OAuthInterceptor,
      ) as OAuthInterceptor).tokens.remove(name);
    }
  }

  void setBearerAuth(String name, String token) {
    if (this.dio.interceptors.any((i) => i is BearerAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is BearerAuthInterceptor,
      ) as BearerAuthInterceptor).tokens[name] = token;
    }
  }

  /// Removes the bearer authentication token associated with the given [name].
  ///
  /// If no [BearerAuthInterceptor] is registered or no token exists for the
  /// given [name], this method has no effect.
  void removeBearerAuth(String name) {
    if (this.dio.interceptors.any((i) => i is BearerAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is BearerAuthInterceptor,
      ) as BearerAuthInterceptor).tokens.remove(name);
    }
  }

  void setBasicAuth(String name, String username, String password) {
    if (this.dio.interceptors.any((i) => i is BasicAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is BasicAuthInterceptor,
      ) as BasicAuthInterceptor).authInfo[name] = BasicAuthInfo(
        username,
        password,
      );
    }
  }

  /// Removes the basic authentication credentials associated with the given [name].
  ///
  /// If no [BasicAuthInterceptor] is registered or no credentials exist for the
  /// given [name], this method has no effect.
  void removeBasicAuth(String name) {
    if (this.dio.interceptors.any((i) => i is BasicAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is BasicAuthInterceptor,
      ) as BasicAuthInterceptor).authInfo.remove(name);
    }
  }

  void setApiKey(String name, String apiKey) {
    if (this.dio.interceptors.any((i) => i is ApiKeyAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (element) => element is ApiKeyAuthInterceptor,
      ) as ApiKeyAuthInterceptor).apiKeys[name] = apiKey;
    }
  }

  /// Removes the API key associated with the given [name].
  ///
  /// If no [ApiKeyAuthInterceptor] is registered or no API key exists for the
  /// given [name], this method has no effect.
  void removeApiKey(String name) {
    if (this.dio.interceptors.any((i) => i is ApiKeyAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (element) => element is ApiKeyAuthInterceptor,
      ) as ApiKeyAuthInterceptor).apiKeys.remove(name);
    }
  }

  /// Get AuditLogApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuditLogApi getAuditLogApi() {
    return AuditLogApi(dio);
  }

  /// Get CallsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CallsApi getCallsApi() {
    return CallsApi(dio);
  }

  /// Get ConversationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ConversationsApi getConversationsApi() {
    return ConversationsApi(dio);
  }

  /// Get CustomerOrganizationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CustomerOrganizationsApi getCustomerOrganizationsApi() {
    return CustomerOrganizationsApi(dio);
  }

  /// Get CustomersApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CustomersApi getCustomersApi() {
    return CustomersApi(dio);
  }

  /// Get FilesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FilesApi getFilesApi() {
    return FilesApi(dio);
  }

  /// Get JobsAndReportsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  JobsAndReportsApi getJobsAndReportsApi() {
    return JobsAndReportsApi(dio);
  }

  /// Get LiveTicketsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LiveTicketsApi getLiveTicketsApi() {
    return LiveTicketsApi(dio);
  }

  /// Get MembersApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  MembersApi getMembersApi() {
    return MembersApi(dio);
  }

  /// Get MessagesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  MessagesApi getMessagesApi() {
    return MessagesApi(dio);
  }

  /// Get NotificationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  NotificationsApi getNotificationsApi() {
    return NotificationsApi(dio);
  }

  /// Get OperatorSettingsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OperatorSettingsApi getOperatorSettingsApi() {
    return OperatorSettingsApi(dio);
  }

  /// Get OrganizationExportApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationExportApi getOrganizationExportApi() {
    return OrganizationExportApi(dio);
  }

  /// Get OrganizationInvitationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationInvitationsApi getOrganizationInvitationsApi() {
    return OrganizationInvitationsApi(dio);
  }

  /// Get OrganizationOverviewApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationOverviewApi getOrganizationOverviewApi() {
    return OrganizationOverviewApi(dio);
  }

  /// Get OrganizationSettingsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationSettingsApi getOrganizationSettingsApi() {
    return OrganizationSettingsApi(dio);
  }

  /// Get OrganizationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationsApi getOrganizationsApi() {
    return OrganizationsApi(dio);
  }

  /// Get PresenceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PresenceApi getPresenceApi() {
    return PresenceApi(dio);
  }

  /// Get ProfileApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ProfileApi getProfileApi() {
    return ProfileApi(dio);
  }

  /// Get RecordingsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RecordingsApi getRecordingsApi() {
    return RecordingsApi(dio);
  }

  /// Get RegistrationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RegistrationApi getRegistrationApi() {
    return RegistrationApi(dio);
  }

  /// Get SubscriptionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SubscriptionsApi getSubscriptionsApi() {
    return SubscriptionsApi(dio);
  }
}
