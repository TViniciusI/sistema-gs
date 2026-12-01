import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Rascunho do RDO guardado no aparelho enquanto o técnico preenche.
/// Se a tela for refeita ou o navegador recarregar, o que já foi digitado
/// volta ao reabrir o mesmo RDO.
class RdoDraftPhoto {
  const RdoDraftPhoto({required this.name, required this.bytes, this.label});

  final String name;
  final String? label;
  final Uint8List bytes;
}

class RdoDraft {
  const RdoDraft({
    required this.date,
    required this.step,
    required this.clockIn,
    required this.lunchStart,
    required this.lunchEnd,
    required this.clockOut,
    required this.description,
    required this.notes,
    required this.responsibleName,
    required this.absentKeys,
    required this.cargoByPerson,
    required this.baseSigner,
    this.photos = const [],
  });

  final DateTime date;
  final int step;
  final String clockIn;
  final String lunchStart;
  final String lunchEnd;
  final String clockOut;
  final String description;
  final String notes;
  final String responsibleName;
  final List<String> absentKeys;
  final Map<String, String> cargoByPerson;
  final Map<String, String> baseSigner;
  final List<RdoDraftPhoto> photos;

  bool get hasContent =>
      description.trim().isNotEmpty ||
      notes.trim().isNotEmpty ||
      clockIn.trim().isNotEmpty ||
      lunchStart.trim().isNotEmpty ||
      lunchEnd.trim().isNotEmpty ||
      clockOut.trim().isNotEmpty ||
      photos.isNotEmpty;

  Map<String, dynamic> toJson() => {
    'date': date.toIso8601String(),
    'step': step,
    'clockIn': clockIn,
    'lunchStart': lunchStart,
    'lunchEnd': lunchEnd,
    'clockOut': clockOut,
    'description': description,
    'notes': notes,
    'responsibleName': responsibleName,
    'absentKeys': absentKeys,
    'cargoByPerson': cargoByPerson,
    'baseSigner': baseSigner,
  };
}

class RdoDraftStore {
  RdoDraftStore._();

  static const _prefix = 'gs_rdo_draft_v1_';
  static const _maxPhotoChars = 2500000;
  static final _photoSignatures = <String, String>{};

  static String keyFor({
    required String osId,
    String? existingId,
    required DateTime day,
  }) {
    if (existingId != null && existingId.isNotEmpty) {
      return '$osId|rdo-$existingId';
    }
    final y = day.year.toString().padLeft(4, '0');
    final m = day.month.toString().padLeft(2, '0');
    final d = day.day.toString().padLeft(2, '0');
    return '$osId|new-$y$m$d';
  }

  static String _textKey(String key) => '$_prefix$key';
  static String _photosKey(String key) => '$_prefix${key}_photos';

  static Future<void> save(String key, RdoDraft draft) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (!draft.hasContent) {
        _photoSignatures.remove(key);
        await prefs.remove(_textKey(key));
        await prefs.remove(_photosKey(key));
        return;
      }
      await prefs.setString(_textKey(key), jsonEncode(draft.toJson()));
      await _savePhotos(prefs, key, draft.photos);
    } catch (error) {
      debugPrint('RdoDraftStore.save: $error');
    }
  }

  static Future<void> _savePhotos(
    SharedPreferences prefs,
    String key,
    List<RdoDraftPhoto> photos,
  ) async {
    final signature = [
      for (final photo in photos)
        '${photo.name}|${photo.label}|${photo.bytes.length}',
    ].join(';');
    if (_photoSignatures[key] == signature) return;
    if (photos.isEmpty) {
      _photoSignatures.remove(key);
      await prefs.remove(_photosKey(key));
      return;
    }
    var total = 0;
    final items = <Map<String, dynamic>>[];
    for (final photo in photos) {
      final data = base64Encode(photo.bytes);
      if (total + data.length > _maxPhotoChars) break;
      total += data.length;
      items.add({'name': photo.name, 'label': photo.label, 'data': data});
    }
    try {
      await prefs.setString(_photosKey(key), jsonEncode(items));
      _photoSignatures[key] = signature;
    } catch (error) {
      // Cota do navegador cheia: o texto já foi salvo, só as fotos ficam de fora.
      debugPrint('RdoDraftStore.photos: $error');
    }
  }

  static Future<RdoDraft?> load(String key) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_textKey(key));
      if (raw == null || raw.isEmpty) return null;
      final json = jsonDecode(raw);
      if (json is! Map) return null;
      final date = DateTime.tryParse('${json['date']}');
      if (date == null) return null;
      String text(String name) => '${json[name] ?? ''}';
      Map<String, String> strings(Object? value) => {
        if (value is Map)
          for (final entry in value.entries)
            '${entry.key}': '${entry.value ?? ''}',
      };
      final photos = <RdoDraftPhoto>[];
      final photoRaw = prefs.getString(_photosKey(key));
      if (photoRaw != null && photoRaw.isNotEmpty) {
        try {
          final decoded = jsonDecode(photoRaw);
          if (decoded is List) {
            for (final item in decoded) {
              if (item is! Map) continue;
              final bytes = base64Decode('${item['data'] ?? ''}');
              if (bytes.isEmpty) continue;
              final label = item['label']?.toString();
              photos.add(
                RdoDraftPhoto(
                  name: '${item['name'] ?? 'foto.jpg'}',
                  label: label == null || label.isEmpty ? null : label,
                  bytes: bytes,
                ),
              );
            }
          }
        } catch (_) {}
      }
      final absent = json['absentKeys'];
      return RdoDraft(
        date: date,
        step: (json['step'] as num?)?.toInt() ?? 0,
        clockIn: text('clockIn'),
        lunchStart: text('lunchStart'),
        lunchEnd: text('lunchEnd'),
        clockOut: text('clockOut'),
        description: text('description'),
        notes: text('notes'),
        responsibleName: text('responsibleName'),
        absentKeys: [
          if (absent is List) for (final item in absent) '$item',
        ],
        cargoByPerson: strings(json['cargoByPerson']),
        baseSigner: strings(json['baseSigner']),
        photos: photos,
      );
    } catch (error) {
      debugPrint('RdoDraftStore.load: $error');
      return null;
    }
  }

  static Future<void> clear(String key) async {
    _photoSignatures.remove(key);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_textKey(key));
      await prefs.remove(_photosKey(key));
    } catch (_) {}
  }
}
