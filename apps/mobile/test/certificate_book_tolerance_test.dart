import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gs_mobile/data/calibration_models.dart';
import 'package:gs_mobile/features/os/certificate_book_pick_dialog.dart';

/// Fatores aplicados 0,9966 → 0,9937, como no GS-VOL-2026-0304
/// (linearidade 0,29%). Sem conferência o ponto mantém o fator antigo.
CalibrationJob _job(String number, double maxLinearity) {
  FlowPoint point(double flow, double factor) => FlowPoint(
    id: '$number-$flow',
    flowRate: flow,
    verification: [
      for (var i = 0; i < 2; i++)
        VolumeRun(
          id: '$number-$flow-$i',
          objectVolume: 2000,
          standardVolume: 2000 * factor,
        ),
    ],
    conferences: [
      ConferenceAttempt(
        id: '$number-$flow-conf',
        createdAt: DateTime(2026, 12, 4),
        meterFactorApplied: factor,
        runs: [
          for (var i = 0; i < 2; i++)
            VolumeRun(
              id: '$number-$flow-conf-$i',
              objectVolume: 2000,
              standardVolume: 2000,
            ),
        ],
      ),
    ],
  );
  return CalibrationJob(
    id: number,
    number: number,
    kind: CalibrationKind.volumetric,
    createdAt: DateTime(2026, 12, 4),
    limits: CalibrationLimits(
      maxVolumetricErrorPct: 1,
      maxLinearityPct: maxLinearity,
    ),
    points: [point(300, 0.9966), point(1800, 0.9937)],
  );
}

void main() {
  test('mesma medição: a tolerância salva decide a não conformidade', () {
    expect(_job('A', 0.3).passed, isTrue);
    expect(_job('A', 0.3).failedCriteria, isEmpty);
    expect(_job('B', 0.25).passed, isFalse);
    expect(_job('B', 0.25).failedCriteria, ['linearidade']);
  });

  testWidgets('escolha do livro avisa quem sai não conforme', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () => showCertificateBookPickDialog(
              context,
              jobs: [_job('GS-A', 0.3), _job('GS-B', 0.25)],
            ),
            child: const Text('abrir'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('abrir'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Sai NÃO CONFORME'), findsOneWidget);
    expect(find.textContaining('linearidade'), findsOneWidget);
  });
}
