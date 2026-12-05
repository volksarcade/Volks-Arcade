do $migration$
declare
  function_sql text;
begin
  select pg_get_functiondef('public.record_verified_board_run(uuid,text,bigint,integer,boolean)'::regprocedure)
    into function_sql;
  function_sql := replace(function_sql,
    'if p_game_key=''checkers'' and (p_progression_count<5 or v_run.started_at>now()-interval ''5 seconds'') then raise exception ''Complete a full Checkers match first''; end if;',
    'if p_game_key=''checkers'' and (p_progression_count<5 or v_run.started_at>now()-interval ''1 second'') then raise exception ''Complete a full Checkers match first''; end if;');
  function_sql := replace(function_sql,
    'if p_game_key=''connect-four'' and (p_progression_count<3 or v_run.started_at>now()-interval ''5 seconds'') then raise exception ''Complete a full Connect 4 match first''; end if;',
    'if p_game_key=''connect-four'' and (p_progression_count<3 or v_run.started_at>now()-interval ''1 second'') then raise exception ''Complete a full Connect 4 match first''; end if;');
  if function_sql not like '%checkers%interval ''1 second''%' or function_sql not like '%connect-four%interval ''1 second''%' then
    raise exception 'Expected arcade minimum-duration adjustments were not applied';
  end if;
  execute function_sql;
end
$migration$;