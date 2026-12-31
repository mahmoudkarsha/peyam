# sdk-api-dart

Generated client of the API, for Flutter.

## Install

```bash
cd packages/sdk-api-dart
dart pub get
```

## Usage

Generate again after the contract changed (needs Java, Node and Dart):

```bash
packages/sdk-api-dart/tool/generate.sh
```

It is generated from `contracts/openapi.yaml`. Operations marked `x-no-client: true` are left out. Nothing in `lib/src/generated/` is edited by hand.

```dart
import 'package:sdk_api/sdk_api.dart';

final api = SdkApi(dio: dio);
final profile = await api.getMembersApi().getMyMemberProfile();
```

## Contributing

See the [root README](../../README.md).

## License

UNLICENSED, private code.
