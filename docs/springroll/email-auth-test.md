# メール認証＋承認申請制のテスト手順（springroll）

実在のメールアドレスへ送らずに、ローカルのSMTPキャプチャ（Mailpit）で
メール認証と承認申請制の組み合わせをテストする手順。

## 1. Mailpitを起動する

```sh
docker compose -f compose.local-db.yml --profile mail-test up -d mailpit
```

- SMTP: `127.0.0.1:1025`（Misskeyの開発インスタンスから送る先）
- Web UI: `http://127.0.0.1:8025`
- Tailscale経由でスマホ等からUIを見たい場合は、起動時にtailnet IPを指定する:

```sh
MAILPIT_UI_BIND=<tailnet IP> docker compose -f compose.local-db.yml --profile mail-test up -d mailpit
# UI: http://<tailnet IP>:8025
```

UIをインターネットに公開しないこと。localhostかtailnet IPだけに bind する。

## 2. 開発インスタンスのメール設定

コントロールパネル → メール設定（`/admin/email-settings`）で:

- メール送信を有効にする: ON
- SMTPホスト: `127.0.0.1`
- SMTPポート: `1025`
- SMTPユーザー名・パスワード: 空
- SMTP over SSL/TLS: OFF
- 送信元アドレス: `misskey@example.com` など適当なもの

あわせて、登録まわりの設定:

- コントロールパネル → springroll設定（`/admin/springroll`）: 登録モードを「承認申請制」にする
- メール認証を必須にする設定（`emailRequiredForSignup`）をONにする

## 3. テストの流れ

1. ログアウトした状態で新規登録する。メールアドレスは
   `test1@example.com` のような実在しないものでよい
2. MailpitのUI（`http://127.0.0.1:8025`）に確認メールが届くので開き、
   本文の確認リンクをクリックする
3. メール確認が終わっても、承認前はログインできないことを確認する
4. 管理者でログインし、コントロールパネル上部の承認待ち案内、
   または `/admin/approvals` から申請を承認する
5. 承認したアカウントでログインできることを確認する
6. 却下の確認もする場合は、別のアドレスで登録→メール確認→却下し、
   同じユーザー名で再申請できることを確認する

## 4. 後片付け

```sh
docker compose -f compose.local-db.yml --profile mail-test stop mailpit
```

テスト用アカウントは管理画面から削除し、メール設定・登録モードを
元の状態に戻すこと。
