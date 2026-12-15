CREATE TABLE user_role_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users(id),
    changed_by bigint REFERENCES users(id),
    previous_role varchar(20) NOT NULL,
    new_role varchar(20) NOT NULL,
    changed_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((changed_by IS NULL AND previous_role = 'EMPLOYEE' AND new_role = 'ADMIN')
        OR (changed_by IS NOT NULL AND changed_by <> user_id AND
            (previous_role, new_role) IN (('EMPLOYEE','TECHNICIAN'),('TECHNICIAN','EMPLOYEE'))))
);
CREATE INDEX user_role_history_user ON user_role_history (user_id, changed_at DESC);
