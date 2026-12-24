// Acciones de las conexiones de Lior que salen al mundo o no se pueden deshacer.
// Una conexión tiene dos nombres: su código, en la app de Claude, y claude_ai_<Nombre>, en un Claude abierto por programa.
// Son reglas de respaldo: quien decide y explica cada acción es delicado.mjs, que mira el nombre de la acción.
const CONEXIONES = [
  ['510075ff-09cc-482a-b4dd-e5b723b3d817', 'Gmail', 'send_message reply forward trash_message trash_thread delete_draft delete_label'],
  ['5f32bc3d-45c9-47e0-8e35-4a38db698895', 'Google_Drive', 'share_file trash_file'],
  ['17832d17-e359-40cd-b3fa-3829d9732eea', 'Google_Calendar', 'delete_event respond_to_event'],
  ['10073123-927b-4423-a9d4-c6b85632a647', 'Google_Sheets', 'batch_clear_values'],
  ['1a59c906-04da-521d-bda7-7f71b9f9e01c', 'Claude_Docs', 'delete'],
  ['48dc0551-344f-439d-82c9-08401d2f3c39', 'Vercel', 'create_deployment request_promote request_rollback assign_alias add_project_domain buy_domain buy_credits create_or_transfer_domain replace_domain_dns_records remove_record start_board_thread schedule_board_message delete_sandbox delete_drive pause_project'],
  ['1c3f6bf1-63a8-4ea7-ad38-e5413533adaa', 'Supabase', 'apply_migration deploy_edge_function delete_branch delete_notebook merge_branch reset_branch pause_project'],
  ['426d4b87-5acc-41c1-a6cb-9d6637831553', 'Canva', 'publish-brand-template comment-on-design reply-to-comment'],
  ['4464d946-e12f-433b-b8ad-d89b685f49e8', 'Figma', 'send_code_to_figma send_feedback'],
  ['116503f7-bd64-4060-ac55-8f6713ca192e', 'ElevenLabs', 'agents_outbound_call agents_submit_batch_call agents_publish_draft agents_create_deployment agents_delete agents_delete_phone_number agents_bulk_delete_knowledge_base agents_erase_user_memory workspace_invite_member workspace_invite_members creative_delete_brand_kit'],
  [null, 'Slack', 'slack_send_message slack_schedule_message'],
];
export const REGLAS = CONEXIONES.flatMap(([codigo, nombre, acciones]) => [codigo, `claude_ai_${nombre}`].filter(Boolean).flatMap((s) => acciones.split(' ').map((a) => `mcp__${s}__${a}`)));
export const SERVIDORES = CONEXIONES.flatMap(([c, n]) => [c, `claude_ai_${n}`].filter(Boolean));
export const codigosDe = (...nombres) => CONEXIONES.filter(([, n]) => nombres.includes(n)).flatMap(([c, n]) => [c, `claude_ai_${n}`]);
