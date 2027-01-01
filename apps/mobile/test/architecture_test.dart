// Copy to test/architecture_test.dart in an app with architecture: flutter-mvvm (FLUTTER-MVVM-04).
// Checks the layer rules on lib/ imports. Source: harness/choices/architecture.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// What each kind of file may import (DES-MVVM-03). "same" kinds must be in the same
/// feature (ui) or the same repository folder (`data/repositories/<thing>/`).
const allowed = {
  'widgets': {
    'widgets:same',
    'view-model:same',
    'ui-core',
    'domain-model',
    'shared',
    'l10n',
    'routes',
  },
  'view-model': {
    'view-model:same',
    'repository',
    'use-case',
    'domain-model',
    'shared',
  },
  'ui-core': {'ui-core', 'domain-model', 'shared', 'l10n', 'routes'},
  'use-case': {'use-case', 'repository', 'domain-model', 'shared'},
  'domain-model': {'domain-model'},
  'repository': {
    'repository:same',
    'service',
    'api-model',
    'domain-model',
    'shared',
  },
  'service': {'service', 'api-model', 'shared'},
  'api-model': {'api-model'},
  'shared': {'shared'},
  'l10n': {'l10n'},
  'routes': {'routes'},
};

/// Packages a kind of file must not use.
const bannedPackages = {
  'domain-model': [
    'package:flutter/',
    'package:material_ui/',
    'package:cupertino_ui/',
    'package:flutter_riverpod/',
    'package:riverpod/',
    'package:dio/',
    'package:http/',
  ],
  'view-model': [
    'package:material_ui/',
    'package:cupertino_ui/',
    'package:flutter/material.dart',
    'package:flutter/widgets.dart',
    'package:flutter/cupertino.dart',
  ],
};

void main() {
  test('lib/ imports follow the flutter-mvvm rules', () {
    final package = RegExp(
      r'^name:\s*(\S+)',
      multiLine: true,
    ).firstMatch(File('pubspec.yaml').readAsStringSync())!.group(1)!;
    final problems = <String>[];
    for (final file in _sourceFiles()) {
      final from = file.path.replaceAll(r'\', '/').substring('lib/'.length);
      final fromPart = _Part.of(from);
      for (final uri in _directives(file)) {
        if ((bannedPackages[fromPart.kind] ?? const []).any(uri.startsWith)) {
          problems.add(
            '$from imports $uri: not allowed in a ${fromPart.kind} (DES-MVVM-03)',
          );
          continue;
        }
        final to = _resolve(uri, from, package);
        if (to == null) continue; // dart: or another package
        final toPart = _Part.of(to);
        final rules = allowed[fromPart.kind];
        if (rules == null || toPart.kind == 'wiring') {
          if (toPart.kind == 'wiring' && rules != null) {
            problems.add(
              '$from imports $to: only main, config/ and routing/ import the wiring',
            );
          }
          continue; // wiring and unknown files may import anything
        }
        final same = toPart.group != null && toPart.group == fromPart.group;
        final ok =
            rules.contains(toPart.kind) ||
            (same && rules.contains('${toPart.kind}:same'));
        if (!ok) {
          problems.add(
            '$from imports $to: a ${fromPart.kind} may not import a ${toPart.kind} here (DES-MVVM-03)',
          );
        }
      }
    }
    expect(problems, isEmpty, reason: problems.join('\n'));
  });
}

class _Part {
  _Part(this.kind, [this.group]);

  final String kind;

  /// The ui feature, or the repository folder.
  final String? group;

  static _Part of(String path) {
    final s = path.split('/');
    String at(int i) => s.length > i ? s[i] : '';
    switch (at(0)) {
      case 'ui':
        if (at(1) == 'core') return _Part('ui-core');
        if (at(2) == 'view_models') return _Part('view-model', at(1));
        if (at(2) == 'widgets') return _Part('widgets', at(1));
        return _Part('other');
      case 'domain':
        if (at(1) == 'models') return _Part('domain-model');
        if (at(1) == 'use_cases') return _Part('use-case');
        return _Part('other');
      case 'data':
        if (at(1) == 'repositories') {
          return _Part('repository', s.length > 3 ? at(2) : null);
        }
        if (at(1) == 'services') return _Part('service');
        if (at(1) == 'model') return _Part('api-model');
        return _Part('other');
      case 'shared':
        return _Part('shared');
      case 'l10n':
        return _Part('l10n');
      case 'routing':
        // Screens may use the names of the routes, but not the router, which imports every screen.
        return _Part(at(1) == 'routes.dart' ? 'routes' : 'wiring');
      case 'config':
        return _Part('wiring');
      default:
        return _Part(s.length == 1 ? 'wiring' : 'other');
    }
  }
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
