/**
 * Database schema registry — every table, view and field the app uses.
 *
 * Generated from the numbered migrations in backend/supabase/migrations,
 * cross-checked against the live database. The Database page (database.js)
 * renders this as the architecture view and drives its row editor from it.
 *
 * Regenerate after adding a migration: python3 scripts/gen_schema_registry.py
 * (kept beside the generator so the two cannot drift apart silently).
 */
(function (NC) {
  'use strict';

  const TABLES = [
  {
    "name": "account_deletion_requests",
    "label": "Account Deletion Requests",
    "group": "Community",
    "icon": "fa-user-xmark",
    "kind": "table",
    "description": "Readers asking for their account to be removed.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "email",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "google_email",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reason",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'other'",
        "unique": false,
        "check": "reason in ('no-longer-use', 'privacy', 'too-many-emails', 'other')",
        "editable": true
      },
      {
        "name": "note",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'pending'",
        "unique": false,
        "check": "status in ('pending', 'in-progress', 'done', 'rejected')",
        "editable": true
      },
      {
        "name": "handled_by",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [],
    "migration": "039_account_deletion.sql"
  },
  {
    "name": "admin_messages",
    "label": "Admin Messages",
    "group": "Community",
    "icon": "fa-messages",
    "kind": "table",
    "description": "Reader ↔ admin message threads.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "auth",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "sender",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "sender in ('user', 'admin')",
        "editable": true
      },
      {
        "name": "subject",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "body",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "is_read",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "admin_messages",
        "column": "user_id",
        "to": "auth",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [],
    "migration": "007_user_inbox.sql"
  },
  {
    "name": "content_views",
    "label": "Content Views",
    "group": "Community",
    "icon": "fa-eye",
    "kind": "table",
    "description": "One row per counted view of a blog or track.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "b",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content_type",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "content_type in ('blog', 'music')",
        "editable": true
      },
      {
        "name": "content_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "viewer_key",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "viewer_kind",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'guest'",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "036_view_logic.sql"
      },
      {
        "name": "seconds_listened",
        "type": "i",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "036_view_logic.sql"
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [],
    "migration": "025_content_views.sql"
  },
  {
    "name": "profiles",
    "label": "Profiles",
    "group": "Community",
    "icon": "fa-user",
    "kind": "table",
    "description": "Reader accounts (auth.users mirror).",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "auth",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "name",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "email",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": true,
        "check": null,
        "editable": true
      },
      {
        "name": "avatar_url",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "first_name",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "last_name",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "about",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "phone",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "address",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "facebook_id",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "designation",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "location",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "website",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "imgbb_delete_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "profile_completed",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "006_reader_workspace.sql"
      },
      {
        "name": "notifications_enabled",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "011_notifications_enabled.sql"
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "profiles",
        "column": "id",
        "to": "auth",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [
      {
        "from": "forum_discussions",
        "column": "user_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_replies",
        "column": "user_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_discussion_rows",
        "column": "author_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "forum_reply_rows",
        "column": "author_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "migration": "005_reader_profiles.sql"
  },
  {
    "name": "reader_activity",
    "label": "Reader Activity",
    "group": "Community",
    "icon": "fa-chart-line",
    "kind": "table",
    "description": "Daily reading seconds per reader (contributor board).",
    "pk": [
      "user_id",
      "day"
    ],
    "columns": [
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "day",
        "type": "d",
        "nullable": false,
        "pk": false,
        "default": "(timezone('utc', now())::date)",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "seconds",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": "seconds >= 0",
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [],
    "migration": "026_contributors.sql"
  },
  {
    "name": "user_blocks",
    "label": "User Blocks",
    "group": "Community",
    "icon": "fa-user-slash",
    "kind": "table",
    "description": "Who blocked whom.",
    "pk": [
      "blocker_id",
      "blocked_id"
    ],
    "columns": [
      {
        "name": "blocker_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "blocked_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [],
    "migration": "040_content_safety.sql"
  },
  {
    "name": "user_notifications",
    "label": "User Notifications",
    "group": "Community",
    "icon": "fa-bell",
    "kind": "table",
    "description": "In-app notifications for readers.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "auth",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "kind",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "body",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "related_id",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "is_read",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "user_notifications",
        "column": "user_id",
        "to": "auth",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [],
    "migration": "007_user_inbox.sql"
  },
  {
    "name": "user_terms_acceptances",
    "label": "Terms Acceptances",
    "group": "Community",
    "icon": "fa-file-contract",
    "kind": "table",
    "description": "Who accepted which terms version, and how.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "auth",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "terms_version",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(terms_version)) between 1 and 64",
        "editable": true
      },
      {
        "name": "accepted_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "terms_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "terms_url ~ '^https://'",
        "editable": true
      },
      {
        "name": "acceptance_method",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'android_ugc_gate'",
        "unique": false,
        "check": "acceptance_method in ('android_ugc_gate')",
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "user_terms_acceptances",
        "column": "user_id",
        "to": "auth",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [],
    "migration": "041_terms_acceptance_and_secure_article_submission.sql"
  },
  {
    "name": "authors",
    "label": "Authors",
    "group": "Content",
    "icon": "fa-user-pen",
    "kind": "table",
    "description": "The writers behind the articles.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "imgbb_delete_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "ImgBB remote-delete link"
      },
      {
        "name": "image_meta",
        "type": "jsonb",
        "nullable": true,
        "pk": false,
        "default": "'{}'::jsonb",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "designation",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "description",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "is_verified",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "location",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "blogs",
        "column": "author_id",
        "to": "authors",
        "toColumn": "id",
        "onDelete": null
      }
    ]
  },
  {
    "name": "blog_tag_counts",
    "label": "Blog Tag Counts",
    "group": "Content",
    "icon": "fa-tags",
    "kind": "view",
    "description": "View: tag catalogue with per-tag article counts.",
    "pk": [],
    "columns": [
      {
        "name": "tag_key",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "Normalised tag key"
      },
      {
        "name": "tag",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "Most common spelling"
      },
      {
        "name": "issue_year",
        "type": "integer",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "Annual-issue year, if any"
      },
      {
        "name": "is_issue",
        "type": "boolean",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "total",
        "type": "bigint",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "Articles carrying the tag"
      },
      {
        "name": "published",
        "type": "bigint",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "Published articles carrying the tag"
      },
      {
        "name": "spellings",
        "type": "text[]",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "All spellings seen"
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": []
  },
  {
    "name": "blogs",
    "label": "Blogs",
    "group": "Content",
    "icon": "fa-newspaper",
    "kind": "table",
    "description": "Articles — the heart of the magazine.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "sub_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Article body (HTML)"
      },
      {
        "name": "category_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "categories",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "author_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "authors",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "status",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": "'Draft'",
        "unique": false,
        "check": "status in ('Draft','Publish')",
        "editable": true
      },
      {
        "name": "tags",
        "type": "text[]",
        "nullable": true,
        "pk": false,
        "default": "'{}'::text[]",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Free tags; tag_keys is derived"
      },
      {
        "name": "seo_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "seo_description",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "video_link",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "pdf_book_link",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "slug",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": true,
        "check": null,
        "editable": true
      },
      {
        "name": "is_slider",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "is_feature",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "is_special_article",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "views_count",
        "type": "bigint",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reading_time_minutes",
        "type": "integer",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "published_date",
        "type": "date",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "category_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Denormalised copy of the category title"
      },
      {
        "name": "category_slug",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Denormalised copy of the category slug"
      },
      {
        "name": "author_name",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Denormalised copy of the author name"
      },
      {
        "name": "author_image",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Denormalised copy of the author image"
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "imgbb_delete_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image_meta",
        "type": "jsonb",
        "nullable": true,
        "pk": false,
        "default": "'{}'::jsonb",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "inline_media",
        "type": "jsonb",
        "nullable": true,
        "pk": false,
        "default": "'{}'::jsonb",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Images embedded in the article body"
      },
      {
        "name": "pdf_file_provider",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": "'url'",
        "unique": false,
        "check": "in ('url','supabase-storage')",
        "editable": true
      },
      {
        "name": "pdf_storage_path",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "pdf_file_size_mb",
        "type": "numeric(8,2)",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "tag_keys",
        "type": "text[]",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "Generated from tags"
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "blogs",
        "column": "category_id",
        "to": "categories",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "blogs",
        "column": "author_id",
        "to": "authors",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [
      {
        "from": "comments",
        "column": "blog_id",
        "to": "blogs",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "submitted_blogs",
        "column": "converted_blog_id",
        "to": "blogs",
        "toColumn": "id",
        "onDelete": "set null"
      }
    ]
  },
  {
    "name": "categories",
    "label": "Categories",
    "group": "Content",
    "icon": "fa-layer-group",
    "kind": "table",
    "description": "Article sections.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "sub_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "slug",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": true,
        "check": null,
        "editable": true
      },
      {
        "name": "icon_name",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Font Awesome icon name"
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "blogs",
        "column": "category_id",
        "to": "categories",
        "toColumn": "id",
        "onDelete": null
      }
    ]
  },
  {
    "name": "comments",
    "label": "Comments",
    "group": "Content",
    "icon": "fa-comments",
    "kind": "table",
    "description": "Reader comments on articles, with moderation status and soft-delete.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "blog_id",
        "type": "uuid",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "blogs",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "blog_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Denormalised copy of the article title"
      },
      {
        "name": "name",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "address",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "phone",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "email",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "status",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": "'Pending'",
        "unique": false,
        "check": "status in ('Pending','Approved','Rejected')",
        "editable": true
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "user_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Set when a signed-in reader commented"
      },
      {
        "name": "avatar_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "comments",
        "column": "blog_id",
        "to": "blogs",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": []
  },
  {
    "name": "galleries",
    "label": "Galleries",
    "group": "Content",
    "icon": "fa-images",
    "kind": "table",
    "description": "Photo gallery entries.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "description",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "imgbb_delete_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image_meta",
        "type": "jsonb",
        "nullable": true,
        "pk": false,
        "default": "'{}'::jsonb",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "category",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": []
  },
  {
    "name": "pdf_books",
    "label": "PDF Books",
    "group": "Content",
    "icon": "fa-books",
    "kind": "table",
    "description": "Downloadable books and annual issues.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "imgbb_delete_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image_meta",
        "type": "jsonb",
        "nullable": true,
        "pk": false,
        "default": "'{}'::jsonb",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "book_published_date",
        "type": "date",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "link",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "file_provider",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": "'url'",
        "unique": false,
        "check": "in ('url','supabase-storage')",
        "editable": true
      },
      {
        "name": "file_storage_path",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "author_or_editor",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "edition",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "category",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "page_count",
        "type": "integer",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "file_size_mb",
        "type": "numeric(8,2)",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "description",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "reader_book_submissions",
        "column": "published_book_id",
        "to": "pdf_books",
        "toColumn": "id",
        "onDelete": "set null"
      }
    ]
  },
  {
    "name": "reader_book_submissions",
    "label": "Reader Book Submissions",
    "group": "Content",
    "icon": "fa-book-open",
    "kind": "table",
    "description": "Books readers submitted for the library.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "author_or_editor",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "edition",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "category",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "book_published_date",
        "type": "d",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "page_count",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "file_size_mb",
        "type": "n",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "description",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "link",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'Pending'",
        "unique": false,
        "check": "status in ('Pending','Published','Rejected')",
        "editable": true
      },
      {
        "name": "published_book_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "pdf_books",
          "column": "id",
          "onDelete": "set null"
        }
      },
      {
        "name": "reviewed_by",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reviewed_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "reader_book_submissions",
        "column": "published_book_id",
        "to": "pdf_books",
        "toColumn": "id",
        "onDelete": "set null"
      }
    ],
    "referencedBy": [],
    "migration": "052_reader_book_submissions.sql"
  },
  {
    "name": "submitted_blogs",
    "label": "Submitted Blogs",
    "group": "Content",
    "icon": "fa-file-pen",
    "kind": "table",
    "description": "Reader-submitted articles awaiting review.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "designation",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "address",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "phone",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "thumbnail",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "imgbb_delete_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "writer_name",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "writer_designation",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "writer_profile_image",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "writer_profile_delete_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "writer_email",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "writer_facebook",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "note": "Article body (HTML)"
      },
      {
        "name": "status",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": "'Pending'",
        "unique": false,
        "check": "in ('Pending','Reviewed','Approved','Rejected')",
        "editable": true
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "user_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "note": "The reader who submitted it"
      },
      {
        "name": "converted_blog_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "blogs",
          "column": "id",
          "onDelete": "set null"
        },
        "note": "Set when approved into a blog"
      },
      {
        "name": "reviewed_at",
        "type": "timestamptz",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "inline_media",
        "type": "jsonb",
        "nullable": true,
        "pk": false,
        "default": "'{}'::jsonb",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "submitted_blogs",
        "column": "converted_blog_id",
        "to": "blogs",
        "toColumn": "id",
        "onDelete": "set null"
      }
    ],
    "referencedBy": []
  },
  {
    "name": "videos",
    "label": "Videos",
    "group": "Content",
    "icon": "fa-video",
    "kind": "table",
    "description": "Embedded videos.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "video_link",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "platform",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "description",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "thumbnail_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": []
  },
  {
    "name": "dashboard_roles",
    "label": "Dashboard Roles",
    "group": "Dashboard access",
    "icon": "fa-key",
    "kind": "table",
    "description": "Roles and their menu permissions.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "name",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "char_length(btrim(name)) between 2 and 80",
        "editable": true
      },
      {
        "name": "slug",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "char_length(btrim(slug)) between 2 and 80",
        "editable": true
      },
      {
        "name": "description",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "menu_permissions",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'{}'::text[]",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "is_system",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "dashboard_users",
        "column": "role_id",
        "to": "dashboard_roles",
        "toColumn": "id",
        "onDelete": "restrict"
      }
    ],
    "migration": "004_dashboard_access_control.sql"
  },
  {
    "name": "dashboard_sessions",
    "label": "Dashboard Sessions",
    "group": "Dashboard access",
    "icon": "fa-id-card",
    "kind": "table",
    "description": "Active dashboard sessions. Token hashes — do not edit by hand.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "dashboard_users",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "token_hash",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "expires_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "last_seen_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "revoked_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_agent",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "dashboard_sessions",
        "column": "user_id",
        "to": "dashboard_users",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [],
    "migration": "004_dashboard_access_control.sql"
  },
  {
    "name": "dashboard_users",
    "label": "Dashboard Users",
    "group": "Dashboard access",
    "icon": "fa-user-shield",
    "kind": "table",
    "description": "Dashboard logins. Password hashes — do not edit by hand.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "username",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "char_length(btrim(username)) between 3 and 40",
        "editable": true
      },
      {
        "name": "display_name",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "char_length(btrim(display_name)) between 2 and 80",
        "editable": true
      },
      {
        "name": "password_hash",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "role_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "dashboard_roles",
          "column": "id",
          "onDelete": "restrict"
        }
      },
      {
        "name": "is_active",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "must_change_password",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "failed_attempts",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": "failed_attempts >= 0",
        "editable": true
      },
      {
        "name": "locked_until",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "last_login_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "dashboard_users",
        "column": "role_id",
        "to": "dashboard_roles",
        "toColumn": "id",
        "onDelete": "restrict"
      }
    ],
    "referencedBy": [
      {
        "from": "dashboard_sessions",
        "column": "user_id",
        "to": "dashboard_users",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "migration": "004_dashboard_access_control.sql"
  },
  {
    "name": "forum_categories",
    "label": "Forum Categories",
    "group": "Forum",
    "icon": "fa-folder-open",
    "kind": "table",
    "description": "Forum sections.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "slug",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": true,
        "check": null,
        "editable": true
      },
      {
        "name": "title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "description",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "position",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "is_locked",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "forum_discussions",
        "column": "category_id",
        "to": "forum_categories",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_discussion_rows",
        "column": "category_id",
        "to": "forum_categories",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "migration": "029_forum.sql"
  },
  {
    "name": "forum_discussion_rows",
    "label": "Forum Discussion Rows",
    "group": "Forum",
    "icon": "fa-table-list",
    "kind": "view",
    "description": "View: threads joined with category and author.",
    "pk": [],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "category_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "fk": {
          "table": "forum_categories",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "category_slug",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "category_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "excerpt",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "note": "First 240 characters, tags stripped"
      },
      {
        "name": "body",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "author_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "fk": {
          "table": "profiles",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "author_name",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "author_avatar_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "status",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "views_count",
        "type": "bigint",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "replies_count",
        "type": "integer",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "last_reply_at",
        "type": "timestamptz",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "cover_image_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "is_official",
        "type": "boolean",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "forum_discussion_rows",
        "column": "category_id",
        "to": "forum_categories",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "forum_discussion_rows",
        "column": "author_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": []
  },
  {
    "name": "forum_discussions",
    "label": "Forum Discussions",
    "group": "Forum",
    "icon": "fa-comment-dots",
    "kind": "table",
    "description": "Forum threads.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "category_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "forum_categories",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "profiles",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "body",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'Publish'",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "views_count",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "replies_count",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "last_reply_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "cover_image_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "030_forum_answers.sql"
      },
      {
        "name": "cover_delete_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "030_forum_answers.sql"
      },
      {
        "name": "is_official",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "030_forum_answers.sql"
      },
      {
        "name": "author_name",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "032_forum_editorial.sql"
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "forum_discussions",
        "column": "category_id",
        "to": "forum_categories",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_discussions",
        "column": "user_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [
      {
        "from": "forum_replies",
        "column": "discussion_id",
        "to": "forum_discussions",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_reply_rows",
        "column": "discussion_id",
        "to": "forum_discussions",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "migration": "029_forum.sql"
  },
  {
    "name": "forum_reactions",
    "label": "Forum Reactions",
    "group": "Forum",
    "icon": "fa-thumbs-up",
    "kind": "table",
    "description": "Like / dislike / agree on an answer.",
    "pk": [
      "reply_id",
      "reactor_key"
    ],
    "columns": [
      {
        "name": "reply_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "forum_replies",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "reactor_key",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "kind",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "kind in ('like', 'dislike', 'agree')",
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "forum_reactions",
        "column": "reply_id",
        "to": "forum_replies",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [],
    "migration": "030_forum_answers.sql"
  },
  {
    "name": "forum_replies",
    "label": "Forum Replies",
    "group": "Forum",
    "icon": "fa-reply",
    "kind": "table",
    "description": "Answers, including nested replies (parent_id).",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "discussion_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "forum_discussions",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "profiles",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "body",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'Publish'",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "parent_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "forum_replies",
          "column": "id",
          "onDelete": null
        },
        "addedIn": "030_forum_answers.sql"
      },
      {
        "name": "author_name",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "032_forum_editorial.sql"
      },
      {
        "name": "is_official",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "false",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "032_forum_editorial.sql"
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "forum_replies",
        "column": "discussion_id",
        "to": "forum_discussions",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_replies",
        "column": "user_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_replies",
        "column": "parent_id",
        "to": "forum_replies",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [
      {
        "from": "forum_replies",
        "column": "parent_id",
        "to": "forum_replies",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "forum_reactions",
        "column": "reply_id",
        "to": "forum_replies",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "forum_reply_rows",
        "column": "parent_id",
        "to": "forum_replies",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "migration": "029_forum.sql"
  },
  {
    "name": "forum_reply_rows",
    "label": "Forum Reply Rows",
    "group": "Forum",
    "icon": "fa-table-list",
    "kind": "view",
    "description": "View: answers joined with author and reaction counts.",
    "pk": [],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "discussion_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "fk": {
          "table": "forum_discussions",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "parent_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "fk": {
          "table": "forum_replies",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "author_id",
        "type": "uuid",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false,
        "fk": {
          "table": "profiles",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "author_name",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "author_avatar_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "body",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "status",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "like_count",
        "type": "bigint",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "dislike_count",
        "type": "bigint",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "agree_count",
        "type": "bigint",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": false
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "forum_reply_rows",
        "column": "discussion_id",
        "to": "forum_discussions",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "forum_reply_rows",
        "column": "parent_id",
        "to": "forum_replies",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "forum_reply_rows",
        "column": "author_id",
        "to": "profiles",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": []
  },
  {
    "name": "content_report_audit",
    "label": "Report Audit",
    "group": "Moderation",
    "icon": "fa-scroll",
    "kind": "table",
    "description": "Every decision on a report. Audit — do not edit.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "b",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "report_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "content_reports",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "moderator_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "action",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content_type",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content_id",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "previous_status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "new_status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "decision_reason",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "043_report_validation_and_decisions.sql"
      }
    ],
    "audit": true,
    "relationships": [
      {
        "from": "content_report_audit",
        "column": "report_id",
        "to": "content_reports",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [],
    "migration": "042_ugc_consent_reporting_audit.sql"
  },
  {
    "name": "content_reports",
    "label": "Content Reports",
    "group": "Moderation",
    "icon": "fa-flag",
    "kind": "table",
    "description": "What readers reported, and the decision taken.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content_type",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "content_type in ('discussion', 'reply', 'comment', 'profile', 'music', 'ai_output')",
        "editable": true
      },
      {
        "name": "content_id",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reported_user_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reporter_user_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reporter_device",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reason",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "reason in ('harassment', 'hate', 'sexual', 'violence', 'spam', 'copyright', 'misinformation', 'other')",
        "editable": true
      },
      {
        "name": "note",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'open'",
        "unique": false,
        "check": "status in ('open', 'reviewing', 'actioned', 'dismissed')",
        "editable": true
      },
      {
        "name": "handled_by",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "decision_reason",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "043_report_validation_and_decisions.sql"
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "content_report_audit",
        "column": "report_id",
        "to": "content_reports",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "moderation_report_evidence",
        "column": "report_id",
        "to": "content_reports",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "moderation_evidence_access_audit",
        "column": "report_id",
        "to": "content_reports",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "migration": "040_content_safety.sql"
  },
  {
    "name": "moderation_account_events",
    "label": "Account Moderation Events",
    "group": "Moderation",
    "icon": "fa-gavel",
    "kind": "table",
    "description": "Warnings, restrictions and suspensions.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "request_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": true,
        "check": null,
        "editable": true
      },
      {
        "name": "target_user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "moderator_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "action",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "action in ('warning','restrict_publishing','restrict_comments','restrict_forum','suspend','lift')",
        "editable": true
      },
      {
        "name": "reason",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(reason)) between 3 and 1000",
        "editable": true
      },
      {
        "name": "previous_status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "new_status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "restriction_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "moderation_account_events",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "expires_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "moderation_account_events",
        "column": "restriction_id",
        "to": "moderation_account_events",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [
      {
        "from": "moderation_account_events",
        "column": "restriction_id",
        "to": "moderation_account_events",
        "toColumn": "id",
        "onDelete": null
      },
      {
        "from": "moderation_appeals",
        "column": "event_id",
        "to": "moderation_account_events",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "migration": "044_account_moderation_and_ugc_guards.sql"
  },
  {
    "name": "moderation_appeal_audit",
    "label": "Appeal Audit",
    "group": "Moderation",
    "icon": "fa-scroll",
    "kind": "table",
    "description": "Every decision on an appeal. Audit — do not edit.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "b",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "appeal_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "moderation_appeals",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "moderator_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "previous_status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "new_status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reason",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": true,
    "relationships": [
      {
        "from": "moderation_appeal_audit",
        "column": "appeal_id",
        "to": "moderation_appeals",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [],
    "migration": "044_account_moderation_and_ugc_guards.sql"
  },
  {
    "name": "moderation_appeals",
    "label": "Moderation Appeals",
    "group": "Moderation",
    "icon": "fa-scale-balanced",
    "kind": "table",
    "description": "Appeals against a moderation event.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "event_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "moderation_account_events",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "explanation",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(explanation)) between 20 and 2000",
        "editable": true
      },
      {
        "name": "status",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'pending'",
        "unique": false,
        "check": "status in ('pending','reviewing','accepted','rejected')",
        "editable": true
      },
      {
        "name": "outcome_reason",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "moderation_appeals",
        "column": "event_id",
        "to": "moderation_account_events",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [
      {
        "from": "moderation_appeal_audit",
        "column": "appeal_id",
        "to": "moderation_appeals",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "migration": "044_account_moderation_and_ugc_guards.sql"
  },
  {
    "name": "moderation_evidence_access_audit",
    "label": "Evidence Access Audit",
    "group": "Moderation",
    "icon": "fa-scroll",
    "kind": "table",
    "description": "Who opened report evidence. Audit — do not edit.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "b",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "report_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "content_reports",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "dashboard_user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "accessed_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": true,
    "relationships": [
      {
        "from": "moderation_evidence_access_audit",
        "column": "report_id",
        "to": "content_reports",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [],
    "migration": "048_evidence_access_audit.sql"
  },
  {
    "name": "moderation_policy_audit",
    "label": "Policy Audit",
    "group": "Moderation",
    "icon": "fa-scroll",
    "kind": "table",
    "description": "Every change to the policy catalogue. Audit — do not edit.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "b",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "policy_code",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "moderation_policy_categories",
          "column": "code",
          "onDelete": null
        }
      },
      {
        "name": "moderator_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "reason",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "previous_value",
        "type": "j",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "new_value",
        "type": "j",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": true,
    "relationships": [
      {
        "from": "moderation_policy_audit",
        "column": "policy_code",
        "to": "moderation_policy_categories",
        "toColumn": "code",
        "onDelete": null
      }
    ],
    "referencedBy": [],
    "migration": "046_moderation_policy_catalog.sql"
  },
  {
    "name": "moderation_policy_categories",
    "label": "Policy Categories",
    "group": "Moderation",
    "icon": "fa-book",
    "kind": "table",
    "description": "The moderation policy catalogue.",
    "pk": [
      "code"
    ],
    "columns": [
      {
        "name": "code",
        "type": "t",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "label",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(label)) between 1 and 100",
        "editable": true
      },
      {
        "name": "description",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(description)) between 3 and 1000",
        "editable": true
      },
      {
        "name": "severity",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "severity in ('low','medium','high')",
        "editable": true
      },
      {
        "name": "content_types",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "recommended_action",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "recommended_action in ('review','warning','remove','restrict')",
        "editable": true
      },
      {
        "name": "appeal_eligible",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "moderation_policy_audit",
        "column": "policy_code",
        "to": "moderation_policy_categories",
        "toColumn": "code",
        "onDelete": null
      }
    ],
    "migration": "046_moderation_policy_catalog.sql"
  },
  {
    "name": "moderation_report_evidence",
    "label": "Report Evidence",
    "group": "Moderation",
    "icon": "fa-camera",
    "kind": "table",
    "description": "Snapshot of the reported content at report time.",
    "pk": [
      "report_id"
    ],
    "columns": [
      {
        "name": "report_id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "content_reports",
          "column": "id",
          "onDelete": null
        }
      },
      {
        "name": "content_type",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "content_id",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "author_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "snapshot",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "captured_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "moderation_report_evidence",
        "column": "report_id",
        "to": "content_reports",
        "toColumn": "id",
        "onDelete": null
      }
    ],
    "referencedBy": [],
    "migration": "045_report_evidence.sql"
  },
  {
    "name": "music_loves",
    "label": "Music Loves",
    "group": "Music",
    "icon": "fa-heart",
    "kind": "table",
    "description": "Who loved which track.",
    "pk": [
      "track_id",
      "user_id"
    ],
    "columns": [
      {
        "name": "track_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "music_tracks",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "music_loves",
        "column": "track_id",
        "to": "music_tracks",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [],
    "migration": "020_music_loves.sql"
  },
  {
    "name": "music_playlist_tracks",
    "label": "Playlist Tracks",
    "group": "Music",
    "icon": "fa-list-ul",
    "kind": "table",
    "description": "Tracks inside a playlist, in order.",
    "pk": [
      "playlist_id",
      "track_id"
    ],
    "columns": [
      {
        "name": "playlist_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "music_playlists",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "track_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "fk": {
          "table": "music_tracks",
          "column": "id",
          "onDelete": "cascade"
        }
      },
      {
        "name": "sort_order",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "added_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [
      {
        "from": "music_playlist_tracks",
        "column": "playlist_id",
        "to": "music_playlists",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "music_playlist_tracks",
        "column": "track_id",
        "to": "music_tracks",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "referencedBy": [],
    "migration": "015_music_player.sql"
  },
  {
    "name": "music_playlists",
    "label": "Music Playlists",
    "group": "Music",
    "icon": "fa-list-music",
    "kind": "table",
    "description": "Reader playlists.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(title)) > 0",
        "editable": true
      },
      {
        "name": "kind",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'custom'",
        "unique": false,
        "check": "kind in ('custom', 'loved')",
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "music_playlist_tracks",
        "column": "playlist_id",
        "to": "music_playlists",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "migration": "015_music_player.sql"
  },
  {
    "name": "music_tracks",
    "label": "Music Tracks",
    "group": "Music",
    "icon": "fa-music",
    "kind": "table",
    "description": "The music library.",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(title)) > 0",
        "editable": true
      },
      {
        "name": "artist",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "album",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "genre",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "description",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "thumbnail_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "imgbb_delete_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "image_meta",
        "type": "j",
        "nullable": false,
        "pk": false,
        "default": "'{}'::jsonb",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "audio_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "length(btrim(audio_url)) > 0",
        "editable": true
      },
      {
        "name": "file_provider",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'url'",
        "unique": false,
        "check": "file_provider in ('url', 'supabase-storage')",
        "editable": true
      },
      {
        "name": "file_storage_path",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "duration_seconds",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": "duration_seconds >= 0",
        "editable": true
      },
      {
        "name": "file_size_mb",
        "type": "n",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": "file_size_mb >= 0",
        "editable": true
      },
      {
        "name": "sort_order",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "lyrics",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "015_music_player.sql"
      },
      {
        "name": "video_link",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "017_music_video_link.sql"
      },
      {
        "name": "user_id",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "018_music_user_id.sql"
      },
      {
        "name": "artist_image",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "019_music_artist_album.sql"
      },
      {
        "name": "artist_description",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "019_music_artist_album.sql"
      },
      {
        "name": "album_image",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "019_music_artist_album.sql"
      },
      {
        "name": "album_description",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "019_music_artist_album.sql"
      },
      {
        "name": "love_count",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "020_music_loves.sql"
      },
      {
        "name": "uploader_name",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "024_uploader_and_public_profile.sql"
      },
      {
        "name": "views_count",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "024_uploader_and_public_profile.sql"
      },
      {
        "name": "bn_title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "038_music_bn_fields.sql"
      },
      {
        "name": "bn_artist",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "038_music_bn_fields.sql"
      },
      {
        "name": "bn_album",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true,
        "addedIn": "038_music_bn_fields.sql"
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [
      {
        "from": "music_playlist_tracks",
        "column": "track_id",
        "to": "music_tracks",
        "toColumn": "id",
        "onDelete": "cascade"
      },
      {
        "from": "music_loves",
        "column": "track_id",
        "to": "music_tracks",
        "toColumn": "id",
        "onDelete": "cascade"
      }
    ],
    "migration": "014_music_tracks.sql"
  },
  {
    "name": "app_language_files",
    "label": "App Language Files",
    "group": "System",
    "icon": "fa-language",
    "kind": "table",
    "description": "The translation CSVs the app downloads.",
    "pk": [
      "lang"
    ],
    "columns": [
      {
        "name": "lang",
        "type": "t",
        "nullable": false,
        "pk": true,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "label",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "csv",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "row_count",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [],
    "migration": "023_app_language_files.sql"
  },
  {
    "name": "settings",
    "label": "Settings",
    "group": "System",
    "icon": "fa-gear",
    "kind": "table",
    "description": "Site-wide settings (single row).",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "uuid",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": false,
        "note": "Single-row table"
      },
      {
        "name": "site_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "site_description",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "logo_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "favicon_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "default_seo_title",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "default_seo_description",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "contact_email",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "contact_phone",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "facebook_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "youtube_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "instagram_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "hero_slider_enabled",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "featured_articles_enabled",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "special_articles_enabled",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "allow_comments",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "allow_user_submissions",
        "type": "boolean",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "updated_at",
        "type": "timestamptz",
        "nullable": false,
        "pk": false,
        "default": "timezone('utc', now())",
        "unique": false,
        "check": null,
        "editable": false
      },
      {
        "name": "site_tagline",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "contact_address",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "whatsapp_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "play_store_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "ad_image_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "ad_link_url",
        "type": "text",
        "nullable": true,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": []
  },
  {
    "name": "app_announcements",
    "label": "app_announcements",
    "group": "Other",
    "icon": "fa-table",
    "kind": "table",
    "description": "",
    "pk": [
      "id"
    ],
    "columns": [
      {
        "name": "id",
        "type": "u",
        "nullable": false,
        "pk": true,
        "default": "gen_random_uuid()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "kind",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "'greeting'",
        "unique": false,
        "check": "kind in ('festival', 'notice', 'greeting', 'custom')",
        "editable": true
      },
      {
        "name": "title",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": null,
        "unique": false,
        "check": "char_length(btrim(title)) between 1 and 150",
        "editable": true
      },
      {
        "name": "body",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": "char_length(body) <= 2000",
        "editable": true
      },
      {
        "name": "html",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": "char_length(html) <= 200000",
        "editable": true
      },
      {
        "name": "image_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": "char_length(image_url) <= 2048",
        "editable": true
      },
      {
        "name": "video_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": "char_length(video_url) <= 2048",
        "editable": true
      },
      {
        "name": "action_label",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": "char_length(action_label) <= 60",
        "editable": true
      },
      {
        "name": "action_url",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "''",
        "unique": false,
        "check": "char_length(action_url) <= 2048",
        "editable": true
      },
      {
        "name": "is_active",
        "type": "b",
        "nullable": false,
        "pk": false,
        "default": "true",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "priority",
        "type": "i",
        "nullable": false,
        "pk": false,
        "default": "0",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "starts_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "ends_at",
        "type": "t",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_by",
        "type": "u",
        "nullable": true,
        "pk": false,
        "default": null,
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "created_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      },
      {
        "name": "updated_at",
        "type": "t",
        "nullable": false,
        "pk": false,
        "default": "now()",
        "unique": false,
        "check": null,
        "editable": true
      }
    ],
    "audit": false,
    "relationships": [],
    "referencedBy": [],
    "migration": "055_app_announcements.sql"
  }
];

  const byName = Object.fromEntries(TABLES.map((table) => [table.name, table]));

  NC.schema = Object.freeze({
    tables: TABLES,
    byName,
    groups: Object.freeze([...new Set(TABLES.map((table) => table.group))]),
    relationships: Object.freeze([
  {
    "from": "blogs",
    "column": "category_id",
    "to": "categories",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "blogs",
    "column": "author_id",
    "to": "authors",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "comments",
    "column": "blog_id",
    "to": "blogs",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "submitted_blogs",
    "column": "converted_blog_id",
    "to": "blogs",
    "toColumn": "id",
    "onDelete": "set null"
  },
  {
    "from": "dashboard_users",
    "column": "role_id",
    "to": "dashboard_roles",
    "toColumn": "id",
    "onDelete": "restrict"
  },
  {
    "from": "dashboard_sessions",
    "column": "user_id",
    "to": "dashboard_users",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "profiles",
    "column": "id",
    "to": "auth",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "user_notifications",
    "column": "user_id",
    "to": "auth",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "admin_messages",
    "column": "user_id",
    "to": "auth",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "music_playlist_tracks",
    "column": "playlist_id",
    "to": "music_playlists",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "music_playlist_tracks",
    "column": "track_id",
    "to": "music_tracks",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "music_loves",
    "column": "track_id",
    "to": "music_tracks",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "forum_discussions",
    "column": "category_id",
    "to": "forum_categories",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "forum_discussions",
    "column": "user_id",
    "to": "profiles",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "forum_replies",
    "column": "discussion_id",
    "to": "forum_discussions",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "forum_replies",
    "column": "user_id",
    "to": "profiles",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "forum_replies",
    "column": "parent_id",
    "to": "forum_replies",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "forum_reactions",
    "column": "reply_id",
    "to": "forum_replies",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "user_terms_acceptances",
    "column": "user_id",
    "to": "auth",
    "toColumn": "id",
    "onDelete": "cascade"
  },
  {
    "from": "content_report_audit",
    "column": "report_id",
    "to": "content_reports",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "moderation_account_events",
    "column": "restriction_id",
    "to": "moderation_account_events",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "moderation_appeals",
    "column": "event_id",
    "to": "moderation_account_events",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "moderation_appeal_audit",
    "column": "appeal_id",
    "to": "moderation_appeals",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "moderation_report_evidence",
    "column": "report_id",
    "to": "content_reports",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "moderation_policy_audit",
    "column": "policy_code",
    "to": "moderation_policy_categories",
    "toColumn": "code",
    "onDelete": null
  },
  {
    "from": "moderation_evidence_access_audit",
    "column": "report_id",
    "to": "content_reports",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "reader_book_submissions",
    "column": "published_book_id",
    "to": "pdf_books",
    "toColumn": "id",
    "onDelete": "set null"
  },
  {
    "from": "forum_discussion_rows",
    "column": "category_id",
    "to": "forum_categories",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "forum_discussion_rows",
    "column": "author_id",
    "to": "profiles",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "forum_reply_rows",
    "column": "discussion_id",
    "to": "forum_discussions",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "forum_reply_rows",
    "column": "parent_id",
    "to": "forum_replies",
    "toColumn": "id",
    "onDelete": null
  },
  {
    "from": "forum_reply_rows",
    "column": "author_id",
    "to": "profiles",
    "toColumn": "id",
    "onDelete": null
  }
]),
    tableCount: TABLES.length,
    fieldCount: TABLES.reduce((n, table) => n + table.columns.length, 0)
  });
})(window.NC);
