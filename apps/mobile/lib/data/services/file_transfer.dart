import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/shared/errors/api_error.dart';

/// Moves the content of files. The storage has links of its own, which are
/// fetched without the app's `dio`: that one adds the session to every request.
class FileTransfer {
  /// `api` asks the API for links; `storage` talks to the storage.
  FileTransfer({required this._api, Dio? storage})
    : _storage = storage ?? Dio();

  final Dio _api;
  final Dio _storage;

  /// The link behind `GET /v1/files/{fileId}/content`.
  Future<String> contentLink(String fileId, {String? size}) async {
    try {
      final response = await _api.get<Object>(
        '/v1/files/${Uri.encodeComponent(fileId)}/content',
        queryParameters: {'size': ?size},
        options: Options(
          followRedirects: false,
          responseType: ResponseType.plain,
          validateStatus: (status) => status == 302,
        ),
      );
      final link = response.headers.value('location');
      if (link == null) throw const FileSystemException('No link');
      return response.requestOptions.uri.resolve(link).toString();
    } on DioException catch (error) {
      throw error is ApiError ? error : ApiError.from(error);
    }
  }

  /// The `downloadUrl` of `GET /v1/files/{fileId}`, for any type.
  Future<String> downloadLink(String fileId) async {
    try {
      final response = await _api.get<Map<String, dynamic>>(
        '/v1/files/${Uri.encodeComponent(fileId)}',
      );
      final link = response.data?['downloadUrl'] as String?;
      if (link == null) {
        // Not checked yet, or refused.
        throw ApiError.from(
          DioException(
            requestOptions: response.requestOptions,
            response: Response<Object>(
              requestOptions: response.requestOptions,
              statusCode: 409,
              data: <String, dynamic>{'code': 'FILE_NOT_READY'},
            ),
          ),
        );
      }
      return response.requestOptions.uri.resolve(link).toString();
    } on DioException catch (error) {
      throw error is ApiError ? error : ApiError.from(error);
    }
  }

  /// Saves what is behind [link] at [path]. A half file is never left there.
  Future<void> download(
    String link,
    String path, {
    void Function(double part)? onProgress,
  }) async {
    final part = '$path.part';
    await File(path).parent.create(recursive: true);
    try {
      await _storage.download(
        link,
        part,
        onReceiveProgress: (done, total) {
          if (total > 0) onProgress?.call(done / total);
        },
      );
    } on DioException catch (error) {
      // The link is a secret of its own: it goes into no report.
      throw ApiError.from(
        DioException(
          requestOptions: RequestOptions(),
          type: error.type,
          response: error.response == null
              ? null
              : Response<dynamic>(
                  requestOptions: RequestOptions(),
                  statusCode: error.response!.statusCode,
                ),
        ),
      );
    }
    await File(part).rename(path);
  }

  /// Sends a large file to its upload link.
  Future<void> put(
    String link,
    String path,
    String contentType, {
    void Function(int sent, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    final file = File(path);
    try {
      await _storage.put<void>(
        link,
        data: file.openRead(),
        onSendProgress: onProgress,
        cancelToken: cancelToken,
        options: Options(
          headers: {
            Headers.contentTypeHeader: contentType,
            Headers.contentLengthHeader: await file.length(),
          },
        ),
      );
    } on DioException catch (error) {
      throw ApiError.from(
        DioException(requestOptions: RequestOptions(), type: error.type),
      );
    }
  }
}

/// The file transfer; tests override it.
final fileTransferProvider = Provider<FileTransfer>(
  (ref) => FileTransfer(api: ref.watch(apiClientProvider).dio),
);
