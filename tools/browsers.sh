#!/usr/bin/env bash
# Installs the browsers for the tests, e.g.: tools/browsers.sh chromium webkit
# On 26.12.2026 Ubuntu's Azure server sent 9 MB in 2.5 minutes and a run was stuck for 16 minutes. So every try has a time
# limit, the next one asks Ubuntu's main server, and files that are already here are not loaded again.
set -u
mkdir -p "$HOME/apt/partial"
sudo tee /etc/apt/apt.conf.d/99storyme >/dev/null <<CONF
Acquire::Retries "3";
Acquire::http::Timeout "15";
Acquire::https::Timeout "15";
APT::Keep-Downloaded-Packages "true";
Dir::Cache::Archives "$HOME/apt/";
CONF
sudo rm -f /var/lib/man-db/auto-update   # rebuilding the manual pages takes minutes and nobody reads them here
for limit in 150 300 300; do
  timeout -k 10 "$limit" python -m playwright install --with-deps "$@" && exit 0
  echo "Not finished within $limit seconds, trying Ubuntu's main server."
  sudo pkill -9 -x apt-get; sudo pkill -9 -x dpkg; sleep 2; sudo dpkg --configure -a
  sudo sed -i 's|azure\.archive\.ubuntu\.com|archive.ubuntu.com|g' /etc/apt/apt-mirrors.txt /etc/apt/sources.list /etc/apt/sources.list.d/* 2>/dev/null
done
exit 1
