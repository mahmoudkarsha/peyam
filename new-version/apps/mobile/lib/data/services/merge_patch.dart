import 'package:dio/dio.dart';

/// A change as a merge patch (RFC 7386): a value of `null` removes it. The
/// generated client leaves out what is `null`, so such a change goes this way.
/// Throws an `ApiError`.
Future<Map<String, dynamic>> mergePatch(
  Dio dio,
  String path,
  Map<String, Object?> changes,
) async {
  final response = await dio.patch<Map<String, dynamic>>(
    path,
    data: changes,
    options: Options(contentType: 'application/merge-patch+json'),
  );
  return response.data!;
}
