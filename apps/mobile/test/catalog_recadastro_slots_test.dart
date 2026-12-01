import 'package:flutter_test/flutter_test.dart';
import 'package:gs_mobile/data/calibration_models.dart';
import 'package:gs_mobile/data/models.dart';

// BABET OS 048/26: SKID 30 recadastrado (FT-30/FT-31 → "FT 30" com dois
// produtos). Os certificados feitos ficaram no cadastro antigo e o app criou
// mais dois slots vazios para o FT 30 novo.
void main() {
  final client = SavedClient(
    id: 'babet',
    name: 'BABET',
    cnpj: '34.274.233/0025-71',
    equipment: const [
      ClientEquipment(
        id: 'new-30-meter',
        systemType: 'Sistema de Descarregamento',
        equipmentType: 'Medidor',
        instrumentRole: 'meter',
        quantity: 1,
        installLocation: 'BAIA 24',
        systemId: 'sys-30',
        systemTag: 'SKID 30',
        tag: 'FT 30',
        serialNumber: 'SK4A/SK4B',
        manufacturer: 'FmcTechnologies',
        model: 'Prme 4',
        product: 'Etanol anidro, Etanol Hidratado',
        presetTag: 'FIQ 30',
        presetSerial: 'PF291S',
      ),
      ClientEquipment(
        id: 'new-30-pt100',
        systemType: 'Sistema de Descarregamento',
        equipmentType: 'PT100',
        instrumentRole: 'pt100',
        quantity: 1,
        installLocation: 'BAIA 24',
        systemId: 'sys-30',
        systemTag: 'SKID 30',
        tag: 'TE 30',
        serialNumber: 'SK4A/SK4B-T',
      ),
    ],
    updatedAt: DateTime(2026, 11, 14),
  );

  OsCalibrationSlot stale(
    String number,
    String oldId,
    String tag,
    String serial,
    String product,
    String jobId,
  ) => OsCalibrationSlot(
    id: 'slot-$number',
    kind: 'volumetric',
    certificateNumber: 'GS-VOL-2026-$number',
    equipmentId: oldId,
    equipmentTag: tag,
    serialNumber: serial,
    product: product,
    jobId: jobId,
    systemTag: 'SKID 30',
    presetTag: 'FIQ-30',
    installLocation: 'Plataforma de Carregamento',
  );

  OsCalibrationSlot fresh(String number, String product) => OsCalibrationSlot(
    id: 'slot-$number',
    kind: 'volumetric',
    certificateNumber: 'GS-VOL-2026-$number',
    equipmentId: 'new-30-meter',
    equipmentTag: 'FT 30',
    serialNumber: 'SK4A/SK4B',
    product: product,
    systemTag: 'SKID 30',
    presetTag: 'FIQ 30',
    installLocation: 'BAIA 24',
  );

  CalibrationJob job(String id, String number, OsCalibrationSlot slot) =>
      CalibrationJob(
        id: id,
        number: 'GS-VOL-2026-$number',
        kind: CalibrationKind.volumetric,
        createdAt: DateTime(2026, 11, 30),
        osId: 'os-48',
        osNumber: '048/26',
        calibrationSlotId: slot.id,
        equipmentId: slot.equipmentId,
        equipmentTag: slot.equipmentTag,
        serialNumber: slot.serialNumber,
        fluid: slot.product,
        systemTag: slot.systemTag,
        presetTag: slot.presetTag,
        installLocation: slot.installLocation,
      );

  test('TAG com hífen ou espaço é o mesmo instrumento', () {
    expect(catalogTagKey('FT-30'), catalogTagKey('FT 30'));
    expect(catalogTagKey(' ft30 '), catalogTagKey('FT 30'));
    expect(catalogTagKey('FT 30'), isNot(catalogTagKey('FT 31')));
  });

  test('certificado do cadastro antigo religa e some a duplicata vazia', () {
    final s0234 = stale(
      '0234',
      'old-30-meter',
      'FT-30',
      'B-1-1-0-1',
      'Etanol Anidro',
      'job-0234',
    );
    final s0281 = stale(
      '0281',
      'old-31-meter',
      'FT-31',
      'B-1-1-0-0',
      'Etanol Hidratado',
      'job-0281',
    );
    final slots = [
      s0234,
      s0281,
      fresh('0287', 'Etanol anidro'),
      fresh('0288', 'Etanol Hidratado'),
    ];
    final jobs = [
      job('job-0234', '0234', s0234),
      job('job-0281', '0281', s0281),
    ];

    final out = refreshOsCalibrationSlots(
      slots: slots,
      client: client,
      jobs: jobs,
      osId: 'os-48',
      osNumber: '048/26',
    );

    expect(
      [for (final s in out) s.certificateNumber],
      ['GS-VOL-2026-0234', 'GS-VOL-2026-0281'],
    );
    expect(out[0].equipmentId, 'new-30-meter');
    expect(out[0].serialNumber, 'SK4A/SK4B');
    expect(out[0].equipmentTag, 'FT 30');
    expect(out[0].product.toLowerCase(), 'etanol anidro');
    expect(out[0].jobId, 'job-0234');
    expect(out[1].equipmentId, 'new-30-meter');
    expect(out[1].product, 'Etanol Hidratado');

    // Certificado passa para o cadastro atual sem perder o resto.
    final catalogIds = {for (final e in client.equipment) e.id};
    final patched = relinkCalibrationJobToCatalog(
      job: jobs[0],
      slot: out[0],
      catalogIds: catalogIds,
    )!;
    expect(patched.equipmentId, 'new-30-meter');
    expect(patched.serialNumber, 'SK4A/SK4B');
    expect(patched.equipmentTag, 'FT 30');
    expect(patched.installLocation, 'BAIA 24');
    expect(patched.fluid, jobs[0].fluid);
    expect(patched.number, jobs[0].number);
    expect(
      relinkCalibrationJobToCatalog(
        job: patched,
        slot: out[0],
        catalogIds: catalogIds,
      ),
      isNull,
    );

    // Depois de gravar os certificados, a OS fica estável.
    final again = refreshOsCalibrationSlots(
      slots: out,
      client: client,
      jobs: [
        patched,
        relinkCalibrationJobToCatalog(
          job: jobs[1],
          slot: out[1],
          catalogIds: catalogIds,
        )!,
      ],
      osId: 'os-48',
      osNumber: '048/26',
    );
    expect(
      [for (final s in again) '${s.certificateNumber}|${s.serialNumber}'],
      [for (final s in out) '${s.certificateNumber}|${s.serialNumber}'],
    );
  });

  test('slot vazio do cadastro antigo com substituto já na OS sai', () {
    final out = refreshOsCalibrationSlots(
      slots: [
        fresh('0287', 'Etanol anidro'),
        OsCalibrationSlot(
          id: 'slot-old',
          kind: 'volumetric',
          certificateNumber: 'GS-VOL-2026-0047',
          equipmentId: 'old-30-meter',
          equipmentTag: 'FT-30',
          serialNumber: 'B-1-1-0-1',
          product: 'Etanol anidro',
          systemTag: 'SKID 30',
        ),
      ],
      client: client,
    );
    expect([for (final s in out) s.certificateNumber], ['GS-VOL-2026-0287']);
  });

  test('sem substituto o slot antigo fica para conferir', () {
    final orphan = OsCalibrationSlot(
      id: 'slot-34',
      kind: 'volumetric',
      certificateNumber: 'GS-VOL-2026-0284',
      equipmentId: 'old-34-meter',
      equipmentTag: 'FT-34',
      serialNumber: 'X-34',
      product: 'Diesel S10',
      jobId: 'job-0284',
      systemTag: 'SKID 34',
    );
    final out = refreshOsCalibrationSlots(slots: [orphan], client: client);
    expect(out.single.equipmentId, 'old-34-meter');
    expect(out.single.serialNumber, 'X-34');
  });

  test('cliente em resumo (sem instrumentos) não mexe nos slots', () {
    final summary = SavedClient(
      id: 'babet',
      name: 'BABET',
      cnpj: '34.274.233/0025-71',
      updatedAt: DateTime(2026, 11, 14),
    );
    final slots = [
      fresh('0287', 'Etanol anidro'),
      stale('0234', 'old-30-meter', 'FT-30', 'B-1-1-0-1', 'Etanol Anidro', 'j'),
    ];
    final out = refreshOsCalibrationSlots(slots: slots, client: summary);
    expect(
      [for (final s in out) '${s.certificateNumber}|${s.equipmentId}'],
      [for (final s in slots) '${s.certificateNumber}|${s.equipmentId}'],
    );
  });
}
