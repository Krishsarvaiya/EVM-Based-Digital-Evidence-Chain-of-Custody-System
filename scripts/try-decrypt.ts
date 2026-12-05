import CryptoJS from "crypto-js";

const ciphertext = "U2FsdGVkX1+Ha1VcQ0RfAHX4+V6pQXr94sNPoiEjQomQYgAy3pbjlxpAJx5vJVVE49OR3dp0cAYgqe8ZBLcBKAZUJw6eB1MTT+P/tLQ+dta1yPqLiBrgj2lKQOiTz23BgV/YZh1PpjmTW2H3lL/2yx9WOnwnsf8dWAngdN1gp0MNDD0whql2Avl8HE+Es93mVdlMb7AeodsiOWh3F5uqEpNenTQ3zYvTgXDy/W9HNG3iSMhRw/Kp4jgy17vu4IdBlXQcjH4Bc02xOOTu3dtG0hqTMM+b7fD/3v/B8TqnY6djDZ8+suV+BtZEpCCnCBxrHp3awnvnymrz0YSXLaQasBzHsfpWom+CRP+pkoEZJkVipLKozFmMgapjWYcTp3B/FZTEMVTzccOQ/AsPrT/CcuV6I0lzfONsl4t5NR67FtBZPEx3HrmG64r0hA5mLgFZx5R3XGbqVEQ+sxHv3F5nz8RwRrpAi7Mz5ro1NDD6+ofs3D+sDsF1TnacLXZXjv0wCoYoaOon4Kk4Nn80yujLlFJg1VeqWiMTcThc6MKLUMs=";

const candidates = [
  "ForensicKey123!",
  "ForensicMasterKey2026!",
  "ForensicSuperSecretPassphrase!",
  "password123",
  "12345678",
  "123456789"
];

for (const key of candidates) {
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, key);
    const decryptedText = bytes.toString(CryptoJS.enc.Utf8);
    if (decryptedText && decryptedText.startsWith("{")) {
      console.log(`FOUND KEY: "${key}"`);
      console.log("Decrypted payload:", decryptedText);
      process.exit(0);
    }
  } catch {}
}

console.log("Key not in common candidates list.");
