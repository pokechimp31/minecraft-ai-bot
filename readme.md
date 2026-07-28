Quick instructions for the technically inclined:
git clone https://github.com/Pokechimp31/minecraft-ai-bot.git
cd minecraft-ai-bot
npm install
Configure Minecraft Server and .env file with Groq API key as described in the in-depth instructions
npm run

In-depth instrcutions:

Johan is a simple AI agent that can, with instruction, perform basic tasks such as walking, pathfinding, and chopping logs.
Johan is powered by Groq's free tier.

Clone Johan's files by running this command:
git clone https://github.com/Pokechimp31/minecraft-ai-bot.git
Enter the directory.

Create a groq API key from their website. Then, create a file called ".env" in your directory folder. It has no name and its filetype is .env. In it, put your API key.
The file should look JUST like this, with your API key instead:

GROQ_API_KEY=your api key

No spaces, parenthises or anything like that. Save it and close.

To run Johan, install the Minecraft server files for your prefered Minecraft version. It's recommended to use 1.21.10, but you can likely use any version post 1.21.
Run the minecraft server and then close the server process.
A new file called settings.json will have populated your server folder. In it, changed 'cracked' to TRUE. This allows players with unverified Minecraft accounts to join your server, and Johan does not own one.

Run the server file again.
Join it from your client (address: localhost).
Open a terminal window from Johan's main filefolder. Run "npm install" to install the required dependencies, followed by "npm start" in the same terminal and Johan should join your server!

Johan's memory consists of the past 3 messages. This can be changed by altering line 1 of memory.js. Keep in mind that higher memory counts, when combined with some editing of Johan's prompt, will give him some more personality. However, this exponentially increases the amount of credits you'll consume. Groq is generous, but you will burn through your credits rather fast so it's not advised to bump memory count past 3.

To change Johan's personality, simply change the prompt starting on line 6 of groq.js.

Enjoy!