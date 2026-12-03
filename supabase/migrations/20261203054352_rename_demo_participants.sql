-- Keep sample identities clear in their names without a separate UI badge.
update private.mock_demo_entries
set display_name = 'Demo Person ' || substring(display_name from '[0-9]+$')
where display_name ~ '^Demo participant [0-9]+$';
