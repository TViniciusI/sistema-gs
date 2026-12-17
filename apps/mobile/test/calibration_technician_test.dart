import 'package:flutter_test/flutter_test.dart';
import 'package:gs_mobile/data/calibration_models.dart';

void main() {
  test('prioriza técnico da OS e ignora conta de desenvolvedor', () {
    expect(
      preferredCalibrationTechnician(
        osTechnicianName: 'Eduardo Wallenberg Pereira Ribeiro',
        userName: 'Vinicius Magalhães',
        userIsDeveloper: true,
      ),
      'Eduardo Wallenberg Pereira Ribeiro',
    );

    expect(
      preferredCalibrationTechnician(
        osTechnicianName: '',
        userName: 'Vinicius Magalhães',
        userIsDeveloper: true,
      ),
      '',
    );

    expect(
      preferredCalibrationTechnician(
        osTechnicianName: '',
        userName: 'Felipe Souza',
        userIsDeveloper: false,
      ),
      'Felipe Souza',
    );
  });

  test('equipe da OS vira um signatário, o responsável técnico', () {
    expect(
      preferredCalibrationTechnician(
        osTechnicianName: 'Cleber Guimarães, Felipe Souza',
        userName: 'Amanda Meline',
        funcoes: {
          'cleber': 'Responsável técnico',
          'felipe': 'Suporte Técnico',
        },
      ),
      'Cleber Guimarães',
    );

    expect(
      certificateSignatory(
        stored: 'Amanda Meline',
        osTechnicianName: 'Cleber Guimarães, Felipe Souza',
        funcoes: {
          'cleber': 'Responsável técnico',
          'felipe': 'Suporte Técnico',
        },
      ),
      'Cleber Guimarães',
    );

    expect(
      certificateSignatory(
        stored: 'Cleber Guimarães, Felipe Souza',
        osTechnicianName: 'Cleber Guimarães, Felipe Souza',
        funcoes: {
          'cleber': 'Responsável técnico',
          'felipe': 'Suporte Técnico',
        },
      ),
      'Cleber Guimarães',
    );

    expect(
      certificateSignatory(
        stored: 'Felipe Souza',
        osTechnicianName: 'Cleber Guimarães, Felipe Souza',
        funcoes: {
          'cleber': 'Responsável técnico',
          'felipe': 'Suporte Técnico',
        },
      ),
      'Felipe Souza',
    );
  });
}
