do $migration$
declare
  function_sql text;
begin
  select pg_get_functiondef('public.record_verified_board_run(uuid,text,bigint,integer,boolean)'::regprocedure)
    into function_sql;
  function_sql := replace(function_sql,
    '''dino'',''pong'',''breakout'',''connect-four''',
    '''dino'',''pong'',''breakout'',''connect-four'',''flappy-bird''');
  function_sql := replace(function_sql,
    '  if p_game_key=''breakout'' and (p_progression_count<5 or v_run.started_at>now()-interval ''4 seconds'') then raise exception ''Survive at least one verified Breakout wave''; end if;',
    '  if p_game_key=''breakout'' and (p_progression_count<5 or v_run.started_at>now()-interval ''4 seconds'') then raise exception ''Survive at least one verified Breakout wave''; end if;
  if p_game_key=''flappy-bird'' and (p_progression_count<1 or v_run.started_at>now()-interval ''4 seconds'') then raise exception ''Complete a verified Flappy Bird flight first''; end if;');
  function_sql := replace(function_sql,
    '(''tetris'',''dino'',''breakout'')',
    '(''tetris'',''dino'',''breakout'',''flappy-bird'')');
  if function_sql not like '%flappy-bird%' or function_sql not like '%Complete a verified Flappy Bird flight first%' then
    raise exception 'Expected verified Flappy Bird reward changes were not applied';
  end if;
  execute function_sql;
end
$migration$;