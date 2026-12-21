import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkContract } from '../../lib/cli/contract.mjs';

export default function ({ section, assert, f, FIX, tempDir }) {
  section('application contract checks type, action, output and local evidence', () => {
    const dir = tempDir('application-contract-');
    const file = path.join(dir, 'zcl_agent_pair.clas.abap');
    const source = fs.readFileSync(f('agent-pair.clas.abap'), 'utf8').replace('view->tag( `Page` ).', [
      'DATA(page) = view->ele( `Page` ).',
      'page->tag( `Input` )->a( n = `id` v = `name` ).',
      'page->tag( `Button` )->a( n = `text` v = `Save` )->a( n = `press` v = client->_event( `SAVE` ) ).',
      'page->tag( `Text` )->a( n = `text` v = client->_bind( caption ) ).',
      'CASE client->get_event( ). WHEN `SAVE`. caption = name. ENDCASE.',
    ].join('\n'));
    fs.writeFileSync(file, source);
    const contract = { version: 1, classes: ['zcl_agent_pair'], controls: [{ id: 'name', type: 'Input' }],
      actions: [{ trigger: 'Save', event: 'SAVE' }], outputs: ['caption'] };
    const check = changes => checkContract({ ...contract, ...changes }, dir).findings;
    assert(!check().length, 'all requirements satisfied');
    const broken = source.replace('`Button`', '`Text`').replace('client->_bind( caption )', '|Result { caption }|')
      .replace('client->view_display', [
        'DATA(cells) = page->ele( `Table` )->ele( `items` )->ele( `ColumnListItem` )->ele( `cells` ).',
        'cells->tag( `Text` )->a( n = `text` v = `{NAME}` ).',
        'cells->tag( `Text` )->a( n = `text` v = `{NAME}` ).',
        'client->view_display',
      ].join('\n'));
    fs.writeFileSync(file, broken);
    const found = check({ controls: [{ id: 'name', type: 'DatePicker' }, { id: 'email', type: 'Input' }],
      forbiddenTexts: ['Save'], actions: [{ trigger: 'Save', event: 'UNDO' }] });
    for (const id of ['contract-control-type', 'contract-missing-control', 'contract-missing-output',
      'missing-action-trigger', 'contract-missing-action', 'non-interactive-click-target', 'incomplete-undo',
      'duplicate-cell-binding', 'stale-calculated-display', 'scaffold-residue']) {
      assert(found.some(f => f.rule === id && f.remedy && f.line > 0), id + ' is actionable');
    }
    const input = path.join(dir, 'contract.json');
    const run = () => spawnSync(process.execPath, [path.join(FIX, '../../cli.mjs'), '--contract', input, dir], { encoding: 'utf8' });
    fs.writeFileSync(input, JSON.stringify(contract));
    const failed = run();
    assert(failed.status === 1 && !JSON.parse(failed.stdout).passed, 'reports failures');
    fs.writeFileSync(input, JSON.stringify({ ...contract, classes: ['../outside'] }));
    assert(run().status === 2, 'rejects invalid manifest');
    assert(fs.readFileSync(file, 'utf8') === broken, 'read only');
  });
}
