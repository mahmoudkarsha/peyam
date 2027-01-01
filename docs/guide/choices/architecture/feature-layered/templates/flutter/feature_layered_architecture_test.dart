// Copy to test/architecture_test.dart in an app with architecture: feature-layered (FLUTTER-FLAY-03).
// Checks the layer and feature rules on lib/ imports. Source: harness/choices/architecture.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// Which layers each layer may import inside its own feature (DES-FLAY-02).
const allowedLayers = {
  'presentation': {'presentation', 'data', 'domain'},
  'data': {'data', 'domain'},
  'domain': {'domain'},
};

/// Packages domain/ must not use (FLUTTER-STR-06).
const domainBannedPackages = [
  'package:flutter/',
  'package:material_ui/',
  'package:cupertino_ui/',
  'package:flutter_riverpod/',
  'package:riverpod/',
  'package:dio/',
  'package:http/',
];

void main() {
  test('lib/ imports follow the feature-layered rules', () {
    final package = RegExp(
      r'^name:\s*(\S+)',
      multiLine: true,
    ).firstMatch(File('pubspec.yaml').readAsStringSync())!.group(1)!;
    final problems = <String>[];
    final uses = <String, Set<String>>{}; // feature -> the other features it imports
    for (final file in _sourceFiles()) {
      final from = file.path.replaceAll(r'\', '/').substring('lib/'.length);
      for (final uri in _directives(file)) {
        final fromPart = _Part.of(from);
        if (fromPart.layer == 'domain' &&
            domainBannedPackages.any(uri.startsWith)) {
          problems.add(
            '$from imports $uri: domain/ is pure Dart (FLUTTER-STR-06)',
          );
          continue;
        }
        final to = _resolve(uri, from, package);
        if (to == null) continue; // dart: or another package
        final toPart = _Part.of(to);
        final problem = _check(fromPart, toPart);
        if (problem != null) problems.add('$from imports $to: $problem');
        if (fromPart.feature != null && toPart.feature != null && fromPart.feature != toPart.feature) {
          uses.putIfAbsent(fromPart.feature!, () => {}).add(toPart.feature!);
        }
      }
    }
    for (final feature in uses.keys) {
      final circle = _circle(feature, uses);
      if (circle != null) problems.add('circle: ${circle.join(' -> ')} (STR-DEP-01)');
    }
    expect(problems, isEmpty, reason: problems.join('\n'));
  });
}

class _Part {
  _Part(this.kind, [this.feature, this.layer]);

  /// kind: feature-layer, feature-entry, barrel, look, shared, app, other.
  final String kind;
  final String? feature;
  final String? layer;

  static _Part of(String path) {
    final s = path.split('/');
    if (s[0] == 'features' && s.length >= 3) {
      if (s.length == 3) {
        return _Part(s[2] == '${s[1]}.dart' ? 'barrel' : 'feature-entry', s[1]);
      }
      return _Part('feature-layer', s[1], s[2]);
    }
    if (s[0] == 'shared') return _Part(s[1] == 'ui' ? 'look' : 'shared');
    if (s[0] == 'app' || s.length == 1) return _Part('app');
    return _Part('other');
  }
}

String? _check(_Part from, _Part to) {
  final sameFeature = from.feature != null && from.feature == to.feature;
  final toFeature = to.feature != null;
  if ((from.kind == 'shared' || from.kind == 'look') && toFeature) {
    return 'shared/ never imports a feature (STR-09c)';
  }
  if (toFeature && !sameFeature && to.kind != 'barrel') {
    return "another feature's internals; import its barrel file (STR-08)";
  }
  if (from.kind == 'feature-layer') {
    if (to.kind == 'app') return 'features never import app/';
    if (to.kind == 'look' && from.layer != 'presentation') {
      return 'only presentation/ uses shared/ui/ (FLUTTER-UI-01)';
    }
    if (from.layer == 'domain' && toFeature && !sameFeature) {
      return 'domain/ imports nothing outside domain/ (DES-FLAY-02)';
    }
    if (sameFeature &&
        to.kind == 'feature-layer' &&
        !(allowedLayers[from.layer]?.contains(to.layer) ?? false)) {
      return '${from.layer}/ may not import ${to.layer}/ (DES-FLAY-02)';
    }
  }
  return null;
}

/// The way from [start] over other features back to itself, or null when there is none.
List<String>? _circle(String start, Map<String, Set<String>> uses) {
  final seen = <String>{};
  List<String>? walk(String feature, List<String> path) {
    for (final next in uses[feature] ?? const <String>{}) {
      if (next == start) return [...path, start];
      if (!seen.add(next)) continue;
      final circle = walk(next, [...path, next]);
      if (circle != null) return circle;
    }
    return null;
  }

  return walk(start, [start]);
}

Iterable<File> _sourceFiles() => Directory('lib')
    .listSync(recursive: true)
    .whereType<File>()
    .where((f) => f.path.endsWith('.dart'))
    .where(
      (f) => !f.path.endsWith('.g.dart') && !f.path.endsWith('.freezed.dart'),
    );

Iterable<String> _directives(File file) => RegExp(
  r'''^\s*(?:import|export)\s+['"]([^'"]+)['"]''',
  multiLine: true,
).allMatches(file.readAsStringSync()).map((m) => m.group(1)!);

String? _resolve(String uri, String from, String package) {
  final own = 'package:$package/';
  if (uri.startsWith(own)) return uri.substring(own.length);
  if (uri.contains(':')) return null;
  final parts = from.split('/')..removeLast();
  for (final segment in uri.split('/')) {
    if (segment == '..') {
      parts.removeLast();
    } else if (segment != '.') {
      parts.add(segment);
    }
  }
  return parts.join('/');
}
