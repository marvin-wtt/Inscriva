# Resources

Data files the backend reads at runtime.

- `common-passwords.txt`: the NCSC's 100,000 most used passwords, from
  [SecLists](https://github.com/danielmiessler/SecLists/blob/master/Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt)
  (MIT License). New passwords on it are refused (`isCommonPassword`).
