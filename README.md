<div align="center">

<img src="https://raw.githubusercontent.com/flynn254/Madmorph/main/assets/bot_logo.png" alt="0% Code Breaker logo" width="220" />

<h2>0% Code Breaker</h2>

<img src="https://readme-typing-svg.demolab.com?font=Arial&weight=500&size=18&duration=2800&pause=900&color=20C878&center=true&vCenter=true&width=480&lines=Pair+your+WhatsApp+session;Auto-connect+and+get+started;Next-generation+WhatsApp+automation" alt="Pair your WhatsApp session · Auto-connect · Next-generation automation" />

<br><br>

<a href="https://heroku.com/deploy?template=https://github.com/flynn254/Madmorph">
  <img src="https://www.herokucdn.com/deploy/button.svg" alt="Deploy to Heroku" />
</a>

<br><br>

<a href="#deploy">
  <img src="https://img.shields.io/badge/PAIR%20YOUR%20WHATSAPP%20SESSION-20C878?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Pair your WhatsApp session" />
</a>

<br><br>

<a href="https://wa.me/254794648028">
  <img src="https://img.shields.io/badge/CONTACT%20THE%20DEVELOPER-111111?style=for-the-badge&logo=whatsapp&logoColor=20C878" alt="Contact the developer on WhatsApp" />
</a>

</div>

<a id="deploy"></a>

## Deploy and pair

Use the Heroku button above to deploy this repository (`flynn254/Madmorph`). After deployment, open the app's URL to get a pairing code for your WhatsApp number. The same page is served by this bot and uses its own WhatsApp connection; `.pair <number>` can also request a code from a connected bot session.

The pairing site supports up to **3 linked device sessions per WhatsApp number** and limits pairing to 5 attempts per number every 15 minutes. Expired, unregistered attempts are cleaned up automatically. Heroku's filesystem is ephemeral, so linked-device sessions stored on disk may need to be paired again after a dyno restart or redeploy. A persistent host can preserve them by setting `SESSION_STORE_PATH` to persistent storage.

Use `.sessioncmd list` to see each session's disabled commands. Manage a session with `.sessioncmd device-2 disable kick remove` or `.sessioncmd device-2 enable kick` (replace `device-2` with the session label shown by the list command). These settings are stored with that device session. Each session processes commands independently and can send its own reply; if the same command is enabled on multiple sessions, each may reply. Disable commands on sessions that should not handle them. Duplicate message deliveries are suppressed within each session. Temporary connection drops reconnect automatically; a logged-out session is deleted and must be paired again.
