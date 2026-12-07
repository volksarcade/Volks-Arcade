-- Allow custom profile banners up to 5 MB. Client validation keeps logo uploads at 2.8 MB.
update storage.buckets
set file_size_limit = 5000000
where id = 'va-profile-media';
